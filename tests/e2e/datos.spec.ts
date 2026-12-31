import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { demo } from './demo'
import { foto, montar, sesion } from './falso'

test('descargar, borrar todo y recuperarlo', async ({ page }) => {
  const datos = demo(), e = await montar(page, { dentro: sesion({ rol: 'usuaria' }), datos })
  const cuantos = e.datos.eventos.length
  await page.goto('/mas')
  await page.getByRole('link', { name: 'Tus datos' }).click()
  await expect(page.getByRole('heading', { name: 'Guardar una copia' })).toBeVisible()
  await page.waitForTimeout(400)
  await foto(page, 'datos')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar mis datos' }).click()])
  expect(d.suggestedFilename()).toBe('agenda-2027-01-13.json')
  const archivo = await d.path()
  expect((JSON.parse(readFileSync(archivo, 'utf8')) as { datos: { eventos: unknown[] } }).datos.eventos).toHaveLength(cuantos)

  await page.getByRole('button', { name: 'Borrar todos mis datos' }).click()
  await expect(page.getByRole('dialog')).toContainText('copias de seguridad cifradas')
  const borrar = page.getByRole('button', { name: 'Borrar todo', exact: true })
  await expect(borrar).toBeDisabled()
  await page.getByLabel(/Escribe BORRAR/).fill('borrar')
  await foto(page, 'datos-borrar')
  await borrar.click()
  await expect(page.getByRole('heading', { name: 'Hola, soy Fonen' })).toBeVisible()
  expect(e.datos.eventos).toEqual([])

  await page.goto('/datos')
  const selector = page.getByLabel('Elegir archivo')
  await selector.setInputFiles({ name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(page.getByRole('alert')).toContainText('no es una copia de esta agenda')
  await selector.setInputFiles(archivo)
  await expect(page.getByRole('dialog')).toContainText(`Tiene ${cuantos} eventos`)
  await foto(page, 'datos-recuperar')
  await page.getByRole('button', { name: 'Sustituir lo que hay' }).click()
  await expect(page.getByRole('link', { name: 'Concentrarme' })).toBeVisible()
  expect(e.datos.eventos).toHaveLength(cuantos)
  expect(e.problemas).toEqual([])
})

test('con cambios sin subir no deja borrar', async ({ page }) => {
  const e = await montar(page, { dentro: sesion({ rol: 'usuaria' }), datos: demo() })
  e.fallar = 500
  await page.goto('/mas')
  await page.getByRole('radio', { name: 'Grande' }).click()
  await page.getByRole('link', { name: 'Tus datos' }).click()
  await page.getByRole('button', { name: 'Borrar todos mis datos' }).click()
  await page.getByLabel(/Escribe BORRAR/).fill('BORRAR')
  await page.getByRole('button', { name: 'Borrar todo', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('aún no se han subido')
  expect(e.datos.eventos.length).toBeGreaterThan(0)
})

test('administración ve la última copia y si llevan días sin salir', async ({ page }) => {
  const e = await montar(page, { dentro: sesion({ rol: 'admin', segundo_factor: true }, 'aal2') })
  await page.goto('/')
  await expect(page.getByText('todavía ninguna')).toBeVisible()
  e.copia = '2027-01-13T03:18:00Z'
  await page.reload()
  await expect(page.getByText('13 de enero a las 4:18')).toBeVisible()
  await expect(page.getByText(/más de dos días/)).toBeHidden()
  e.copia = '2027-01-10T03:18:00Z'
  await page.reload()
  await expect(page.getByText(/más de dos días/)).toBeVisible()
  await foto(page, 'administracion-copia')
})

test('recién guardado algo, espera a que acabe de subir y borra todo', async ({ page }) => {
  const e = await montar(page, { dentro: sesion({ rol: 'usuaria' }), datos: demo() })
  await page.goto('/mas')
  const subido = page.waitForResponse('**/api/cambios')
  await page.getByRole('radio', { name: 'Grande' }).click()
  await subido
  // Lo recién subido sigue un momento en el dispositivo: al recargar se repite, y aquí con mala conexión.
  await page.route('**/api/cambios', async (r) => { await new Promise((f) => setTimeout(f, 1500)); await r.fallback() })
  await page.goto('/datos')
  await page.getByRole('button', { name: 'Borrar todos mis datos' }).click()
  await page.getByLabel(/Escribe BORRAR/).fill('BORRAR')
  await page.getByRole('button', { name: 'Borrar todo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Hola, soy Fonen' })).toBeVisible()
  expect(e.datos.eventos).toEqual([])
  expect(e.problemas).toEqual([])
})
