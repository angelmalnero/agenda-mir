import { expect, test } from '@playwright/test'
import { PERFIL_INICIAL } from '../../src/compartido/valores'
import { demo } from './demo'
import { foto, montar, sesion } from './falso'

const dentro = () => sesion({ rol: 'usuaria' })
const nueva = { perfil: PERFIL_INICIAL }

test('la primera vez: tour, configuración y Hoy ya calculado', async ({ page }, info) => {
  const e = await montar(page, { dentro: dentro(), datos: nueva })
  await page.goto('/')
  for (const [i, t] of ['Hola, soy Fonen', 'Tu día es un pulso', 'Escríbelo como hablas', '¿Hoy no llegas? No pasa nada', 'Concéntrate sin mirar el reloj'].entries()) {
    await expect(page.getByRole('heading', { name: t })).toBeVisible()
    await expect(page.getByText(`Paso ${i + 1} de 5`)).toBeVisible()
    await foto(page, `tour-${i + 1}`)
    await page.getByRole('button', { name: i === 4 ? 'Preparar mi agenda' : 'Siguiente' }).click()
  }
  await expect(page.getByRole('heading', { name: '¿Cómo te llamo?' })).toBeVisible()
  await page.getByLabel('Tu nombre o apodo').fill('Clara')
  await page.getByLabel('Fecha del MIR').fill('2028-01-22')
  await expect(page.getByText('Faltan 374 días.')).toBeVisible()
  await foto(page, 'bienvenida-1')
  await page.getByRole('button', { name: 'Siguiente' }).click()

  await expect(page.getByRole('heading', { name: '¿Cuándo tienes prácticas?' })).toBeVisible()
  for (const d of ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']) await page.getByRole('button', { name: d }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByRole('alert')).toHaveText('Pon a qué hora empieza y acaba: prácticas.')
  await page.getByLabel('Entras').fill('8:00')
  await page.getByLabel('Sales').fill('14:30')
  await page.getByLabel('Trayecto').selectOption('25')
  await page.getByLabel('Rotación actual').fill('Medicina Interna')
  await page.getByLabel('Desde').fill('2027-01-07')
  await page.getByLabel('Hasta').fill('2027-02-05')
  await foto(page, 'bienvenida-2')
  await page.getByRole('button', { name: 'Siguiente' }).click()

  await expect(page.getByRole('heading', { name: '¿Y las clases del MIR?' })).toBeVisible()
  await foto(page, 'bienvenida-3')
  // Volver atrás y corregir no duplica.
  await page.getByRole('button', { name: 'Atrás' }).click()
  await expect(page.getByLabel('Sales')).toHaveValue('14:30')
  await page.getByLabel('Sales').fill('14:00')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Saltar este paso' }).click()
  await expect(page.getByRole('heading', { name: 'Tu día a día' })).toBeVisible()
  await foto(page, 'bienvenida-4')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await foto(page, 'bienvenida-5')
  await page.getByRole('button', { name: 'Empezar' }).click()

  await expect(page.getByRole('link', { name: 'Hoy no llego' }).locator('visible=true')).toBeVisible()
  await expect.poll(() => e.datos.perfil.bienvenida_en).not.toBeNull()
  expect(e.datos.perfil).toMatchObject({ apodo: 'Clara', etapa: 'sexto', examen: '2028-01-22' })
  expect(e.datos.eventos).toHaveLength(1)
  expect(e.datos.eventos[0]).toMatchObject({ titulo: 'Prácticas, Medicina Interna', minutos: 360, viaje: 25, regla: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', hasta: '2027-02-05', inicio: '2027-01-07T07:00:00.000Z' })

  // Un consejo por pantalla, que no vuelve.
  await page.goto('/agenda')
  const consejo = page.getByRole('button', { name: /^Consejo de Fonen/ }).locator('visible=true')
  await expect(consejo).toHaveCount(1)
  await foto(page, 'consejo-agenda')
  await consejo.click()
  await expect(consejo).toHaveCount(0)
  await page.goto('/concentracion')
  await expect(consejo).toHaveCount(1)
  await foto(page, 'consejo-concentracion')
  await consejo.click()
  await expect.poll(() => e.datos.perfil.consejos).toEqual(['agenda', 'concentracion'])
  await page.goto('/agenda')
  await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
  await expect(consejo).toHaveCount(0)
  expect(e.problemas, info.project.name).toEqual([])
})

test('todo se puede saltar', async ({ page }) => {
  const e = await montar(page, { dentro: dentro(), datos: nueva })
  await page.goto('/')
  await page.getByRole('button', { name: /^Saltar/ }).click()
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Saltar este paso' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Hoy no hay nada/ })).toBeVisible()
  await expect.poll(() => e.datos.perfil.bienvenida_en).not.toBeNull()
  expect(e.datos.eventos).toEqual([])
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: /Hoy no hay nada/ })).toBeVisible()
})

test('el tour se repite desde Más, con teclado, puntos y gestos', async ({ page }, info) => {
  await montar(page, { dentro: dentro(), datos: demo() })
  await page.goto('/mas')
  await page.getByRole('link', { name: 'Ver el tour otra vez' }).click()
  await expect(page.getByRole('heading', { name: 'Hola, soy Fonen' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'Tu día es un pulso' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Hola, soy Fonen' })).toBeVisible()
  if (info.project.name === 'movil') {
    await page.evaluate(() => {
      const m = document.querySelector('main')!, t = (x: number) => new Touch({ identifier: 1, target: m, clientX: x, clientY: 300 })
      m.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(300)], changedTouches: [t(300)] }))
      m.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [t(120)] }))
    })
    await expect(page.getByRole('heading', { name: 'Tu día es un pulso' })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Ir al paso 5' }).click()
  await page.getByRole('button', { name: 'Listo' }).click()
  await expect(page.getByRole('link', { name: 'Concentrarme' })).toBeVisible()
})

test('con movimiento reducido se ve el final directamente', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await montar(page, { dentro: dentro(), datos: nueva })
  await page.goto('/')
  await page.getByRole('button', { name: 'Ir al paso 3' }).click()
  await expect(page.getByText('Te cabe', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
