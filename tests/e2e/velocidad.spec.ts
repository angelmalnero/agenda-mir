import { expect, test, type Page } from '@playwright/test'
import { montar, sesion } from './falso'

// Medición, no prueba: MEDIR=1 npx playwright test velocidad --project movil --workers 1
test.skip(!process.env.MEDIR, 'Solo cuando se pide')

const VECES = 7
const mediana = (v: number[]) => Math.round([...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!)
const resumen = (v: number[]) => `mediana ${mediana(v)} ms, peor ${Math.round(Math.max(...v))} ms`

/** Imita un móvil de gama media: procesador 4 veces más lento y 4G flojo. */
async function frenar(p: Page) {
  const c = await p.context().newCDPSession(p)
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await c.send('Network.enable')
  await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 })
}
const hoyVisible = async (p: Page) => {
  await expect(p.getByRole('heading', { name: /Tu día está/ })).toBeVisible()
  return p.evaluate(() => new Promise<number>((si) => requestAnimationFrame(() => setTimeout(() => si(performance.getEntriesByName('hoy-visible')[0]!.startTime)))))
}

test('velocidad', async ({ browser }) => {
  test.setTimeout(90_000)
  const primera: number[] = [], instalada: number[] = [], toques: number[] = []
  for (let i = 0; i < VECES; i++) {
    const contexto = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: 'http://localhost:4173' })
    const p = await contexto.newPage()
    await montar(p, { dentro: sesion({ rol: 'usuaria' }), relojReal: true })
    await frenar(p)
    await p.goto('/')
    primera.push(await hoyVisible(p))
    await p.evaluate(() => navigator.serviceWorker.ready)
    await p.waitForTimeout(1500) // Deja que se guarden los datos y los archivos.
    await p.goto('/')
    instalada.push(await hoyVisible(p))
    await p.goto('/mas')
    await p.evaluate(() => { new PerformanceObserver((l) => l.getEntries().forEach((e) => (((window as never as { t: number[] }).t ??= []).push(e.duration)))).observe({ type: 'event', durationThreshold: 16 } as never) })
    for (const n of ['Guardia de noche', 'Grande', 'Quirófano']) await p.getByRole('radio', { name: n }).tap()
    await p.getByRole('navigation').getByRole('link', { name: 'Hoy' }).filter({ visible: true }).tap()
    await p.waitForTimeout(300)
    toques.push(Math.max(0, ...(await p.evaluate(() => (window as never as { t?: number[] }).t ?? []))))
    await contexto.close()
  }
  console.log(`Hoy, primera visita: ${resumen(primera)}\nHoy, app instalada:   ${resumen(instalada)}\nToque más lento:      ${resumen(toques)}`)
})
