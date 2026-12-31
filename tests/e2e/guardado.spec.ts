import { expect, test } from '@playwright/test'
import { demo } from './demo'
import { montar, sesion } from './falso'

const dentro = () => sesion({ rol: 'usuaria' })

test('cerrar la página nada más guardar no pierde el cambio', async ({ page }) => {
  const e = await montar(page, { dentro: dentro(), datos: demo() })
  await page.goto('/mas')
  await expect(page.getByRole('radio', { name: 'Grande' })).toBeVisible()
  e.fallar = 500 // Sin servidor: lo único que queda es lo guardado en el dispositivo.
  for (const [nombre, tamano] of [['Grande', 'grande'], ['Enorme', 'enorme'], ['Normal', 'normal'], ['Enorme', 'enorme']] as const) {
    await page.evaluate((n) => {
      [...document.querySelectorAll<HTMLElement>('[role=radio]')].find((b) => b.textContent === n)!.click()
      location.reload()
    }, nombre)
    await page.waitForLoadState('load')
    await expect(page.getByRole('radio', { name: nombre })).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('data-texto', tamano)
  }
  e.fallar = 0
  await page.reload()
  await expect.poll(() => e.cambios).toBe(4)
  expect(e.datos.ajustes.tamano_texto).toBe('enorme')
  // Una vez subido, no queda nada pendiente en el dispositivo.
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('envio:'))), { timeout: 8000 }).toEqual([])
})

test('si el servidor rechaza un cambio, vuelve a enseñar lo que hay en él', async ({ page }) => {
  const e = await montar(page, { dentro: dentro(), datos: demo() })
  await page.goto('/mas')
  await page.getByRole('radio', { name: 'Grande' }).click()
  await expect.poll(() => e.cambios).toBe(1)
  // Lo que tiene el dispositivo se ha quedado atrás.
  e.datos = { ...e.datos, ajustes: { ...e.datos.ajustes, tamano_texto: 'enorme' } }
  e.fallar = 422
  await page.getByRole('radio', { name: 'Normal' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Enorme' })).toBeChecked()
})
