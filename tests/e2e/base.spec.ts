import { expect, test } from '@playwright/test'
import { demo } from './demo'
import { foto, guardado, montar, sesion } from './falso'

const USUARIA = () => sesion({ rol: 'usuaria' })

test('entrar: error discreto, contraseña temporal y paso a Hoy', async ({ page }) => {
  const e = await montar(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Hola otra vez' })).toBeVisible()
  await foto(page, 'entrar')
  await page.getByLabel('Email').fill('clara@demo.test')
  await page.getByLabel('Contraseña').fill('mala')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toHaveText('El email o la contraseña no coinciden.')
  await page.getByLabel('Contraseña').fill('temporal-de-prueba')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Elige tu contraseña' })).toBeVisible()
  await foto(page, 'elegir-contrasena')
  await page.getByLabel('Contraseña nueva').fill('una-larga-de-prueba')
  await page.getByLabel('Repítela').fill('una-larga-de-prueba')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('heading', { name: 'Hoy no hay nada' })).toBeVisible()
  expect(e.contrasena).toBe('una-larga-de-prueba')
  expect(e.problemas).toEqual([])
})

test('hoy, menús y sin desbordes', async ({ page, isMobile }) => {
  const e = await montar(page, { dentro: USUARIA(), datos: demo() })
  await page.goto('/')
  await expect(page.getByRole('img', { name: /Son las 16:20/ })).toBeVisible()
  await foto(page, 'hoy')
  const menu = page.getByRole('navigation', { name: 'Principal' }).filter({ visible: true })
  await expect(menu).toHaveCount(1)
  for (const [nombre, ruta] of [['Agenda', '/agenda'], ['MIR', '/mir'], ['Más', '/mas'], ...(isMobile ? [] : [['Prácticas y TFG', '/practicas']])] as [string, string][]) {
    await menu.getByRole('link', { name: nombre }).click()
    await expect(page).toHaveURL(ruta)
    await expect(menu.getByRole('link', { name: nombre })).toHaveAttribute('aria-current', 'page')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), ruta).toBeLessThanOrEqual(0)
  }
  // Zona táctil mínima de 44 px.
  for (const caja of await Promise.all((await menu.getByRole('link').all()).map((l) => l.boundingBox()))) expect(Math.min(caja!.height, caja!.width)).toBeGreaterThanOrEqual(43.9)
  expect(e.problemas).toEqual([])
})

test('ajustes: tema, letra y vuelta atrás si falla', async ({ page }) => {
  const e = await montar(page, { dentro: USUARIA() })
  await page.goto('/mas')
  await expect(page.getByRole('heading', { name: 'A tu gusto' })).toBeVisible()
  await foto(page, 'mas')
  const html = page.locator('html')
  await page.getByRole('radio', { name: 'Guardia de noche' }).click()
  await expect(html).toHaveAttribute('data-tema', 'guardia')
  await page.getByRole('radio', { name: 'Enorme' }).click()
  await expect(html).toHaveAttribute('data-texto', 'enorme')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await foto(page, 'mas-noche-enorme')
  await page.reload()
  await expect(html).toHaveAttribute('data-tema', 'guardia')
  await expect.poll(() => e.cambios).toBe(2)
  e.fallar = 422
  await page.getByRole('radio', { name: 'Quirófano' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(html).toHaveAttribute('data-tema', 'guardia')
  expect(e.problemas).toEqual([])
})

test('tema según la hora', async ({ page }) => {
  await montar(page, { dentro: USUARIA(), datos: demo(), ajustes: { tema: 'auto' }, hora: '2027-01-13T21:00:00Z' })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'guardia')
  await expect(page.getByRole('img', { name: /Son las 22:00/ })).toBeVisible()
  await foto(page, 'hoy-noche')
})

test('seguridad y privacidad', async ({ page }) => {
  const e = await montar(page, { dentro: USUARIA() })
  await page.goto('/seguridad')
  await page.getByRole('button', { name: 'Activarlo' }).click()
  await expect(page.getByAltText('Código QR para la app de códigos')).toBeVisible()
  await foto(page, 'seguridad')
  await page.goto('/privacidad')
  await expect(page.getByRole('heading', { name: 'Quién puede ver tus cosas' })).toBeVisible()
  await foto(page, 'privacidad')
  expect(e.problemas).toEqual([])
})

test('sin conexión abre Hoy con lo guardado y avisa', async ({ page, context }) => {
  await montar(page, { dentro: USUARIA(), ajustes: { tema: 'guardia' }, relojReal: true })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'guardia')
  await guardado(page)
  await context.setOffline(true)
  await page.unroute('**/api/**')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hoy no hay nada' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'guardia')
  await expect(page.getByText('Sin conexión')).toBeVisible()
})

test('cerrar sesión borra lo guardado en el dispositivo', async ({ page }) => {
  await montar(page, { dentro: USUARIA() })
  await page.goto('/mas')
  await expect(page.getByRole('heading', { name: 'A tu gusto' })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page.getByRole('heading', { name: 'Hola otra vez' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('sesion'))).toBeNull()
  await expect(page).toHaveURL('/')
  await page.clock.runFor(3000)
  const quedan = await page.evaluate(() => new Promise<string>((si) => {
    const r = indexedDB.open('agenda')
    r.onsuccess = () => { const t = r.result.transaction('consultas').objectStore('consultas').getAll(); t.onsuccess = () => si(JSON.stringify(t.result)) }
  }))
  expect(quedan).not.toContain('guardia_desde')
})

test('administración: exige segundo paso y no enseña nada antes', async ({ page }) => {
  await montar(page, { dentro: sesion({ rol: 'admin' }, 'aal1', 'admin@demo.test') })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Activa el segundo paso' })).toBeVisible()
  await expect(page.getByAltText('Código QR para la app de códigos')).toBeVisible()
  await foto(page, 'segundo-paso')
})

test('administración: cuentas', async ({ page }) => {
  const e = await montar(page, { dentro: sesion({ rol: 'admin', segundo_factor: true }, 'aal2', 'admin@demo.test') })
  await page.goto('/')
  await page.getByRole('button', { name: 'Gestionar cuentas' }).click()
  await expect(page.getByText('clara@demo.test')).toBeVisible()
  await foto(page, 'administracion')
  await page.getByRole('button', { name: 'Contraseña temporal' }).click()
  await page.getByRole('button', { name: 'Crear contraseña' }).click()
  await expect(page.getByText('abcd-efgh-jkmn-pqrs-tuvw')).toBeVisible()
  await foto(page, 'contrasena-temporal')
  await page.getByRole('button', { name: 'Ya la tengo' }).click()
  await page.getByRole('button', { name: 'Desactivar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Desactivar' }).click()
  await expect(page.getByText('desactivada')).toBeVisible()
  expect(e.problemas).toEqual([])
})
