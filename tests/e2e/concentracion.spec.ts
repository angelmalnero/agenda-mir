import { expect, test, type Page } from '@playwright/test'
import { nuevoEvento } from '../../src/compartido/cambios'
import { empezar, pausar } from '../../src/compartido/concentracion'
import type { Datos } from '../../src/compartido/valores'
import { demo } from './demo'
import { foto, guardado, montar, sesion } from './falso'

const dentro = () => sesion({ rol: 'usuaria' })
const conSemana = (): Partial<Datos> => {
  const s = (dia: number, min: number) => { const t = Date.parse(`2027-01-${dia}T15:00:00Z`); return { ...empezar({ titulo: 'Arritmias', categoria: 'estudio', asignatura: 'Cardiología', evento_id: null }, 'libre', t), version: 1, acabada: true, correccion: min } }
  return { ...demo(), sesiones: [s(11, 130), s(12, 105)], apuntes: [{ id: '00000000-0000-4000-8000-0000000000b1', version: 1, texto: 'Pedir cita en secretaría', hecho: false, fecha: '2027-01-13' }] }
}
const pasan = async (p: Page, min: number) => { for (let i = 0; i < min; i++) { await p.clock.runFor(60_000); await p.waitForTimeout(20) } }

test('del evento a la concentración, con su pausa, su descanso y su suma', async ({ page }) => {
  test.slow() // Simula más de dos horas de reloj, minuto a minuto.
  const e = await montar(page, { dentro: dentro(), datos: conSemana() })
  await page.goto('/')
  await page.getByRole('link', { name: 'Concentrarme' }).click()
  await expect(page.getByRole('heading', { name: 'Valvulopatías' })).toBeVisible()
  await expect(page.getByRole('timer')).toHaveText('50:00')
  await page.locator('button:visible', { hasText: /signatura$/ }).click()
  await page.getByRole('button', { name: 'Cardiología', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await pasan(page, 20)
  await expect(page.getByRole('timer')).toHaveText(/^(30:00|29:59)$/)
  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByRole('button', { name: 'Seguir', exact: true })).toBeVisible()
  await foto(page, 'concentracion')
  await pasan(page, 60)
  await page.getByRole('button', { name: 'Seguir', exact: true }).click()
  await pasan(page, 31)
  await expect(page.getByRole('timer')).toHaveText('0:00')
  await expect(page.getByText('bloque hecho', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Descansar 10 min' }).click()
  await pasan(page, 12)
  await expect(page.getByText('descanso hecho', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Empezar otro bloque' }).click()
  await pasan(page, 5)
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await expect(page.getByText('55 min más de estudio')).toBeVisible()
  await expect.poll(() => e.datos.sesiones.filter((s) => s.acabada).length).toBe(3)
  await page.goto('/estudio')
  await expect(page.getByRole('heading', { name: 'Tus horas de estudio' })).toBeVisible()
  await expect(page.getByText('4 h 50 min').first()).toBeVisible()
  await foto(page, 'horas-de-estudio')
  expect(e.problemas).toEqual([])
})

test('sigue contando sin conexión y al recargar, y lo cruzado va a las notas', async ({ page, context }) => {
  const e = await montar(page, { dentro: dentro(), datos: conSemana() })
  await page.goto('/')
  await guardado(page)
  await page.getByRole('link', { name: 'Concentrarme' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect.poll(() => e.datos.sesiones.length).toBe(3)
  await page.waitForTimeout(1500)
  await context.setOffline(true)
  await page.getByLabel('¿Se te ha cruzado algo?').fill('Comprar café')
  await page.getByRole('button', { name: 'Apuntar' }).click()
  await pasan(page, 10)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible()
  await expect(page.getByText('Comprar café').locator('visible=true')).toBeVisible()
  await context.setOffline(false)
  await expect.poll(async () => { await page.evaluate(() => dispatchEvent(new Event('online'))); return e.datos.apuntes.map((a) => a.texto) }).toContain('Comprar café')
})

test('salir deja elegir, el contador sigue y Hoy lleva de vuelta', async ({ page }) => {
  await montar(page, { dentro: dentro(), datos: demo() })
  await page.goto('/')
  await page.getByRole('link', { name: 'Concentrarme' }).click()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: /^Salir/ }).click()
  await page.getByRole('button', { name: 'Salir y que siga' }).click()
  await pasan(page, 3)
  await page.getByRole('link', { name: 'Seguir estudiando' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^4[67]:/)
})

test('ritmo propio, cambio a mitad y corrección a mano', async ({ page }) => {
  const e = await montar(page, { dentro: dentro(), datos: demo() })
  await page.goto('/concentracion')
  await page.getByLabel('Qué vas a estudiar').fill('Repaso de neurología')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await pasan(page, 10)
  await page.getByRole('button', { name: 'Ritmo y avisos' }).click()
  await page.getByLabel('Estudio, min').fill('45')
  await page.getByLabel('Descanso, min').fill('15')
  await foto(page, 'ritmo-y-avisos')
  await page.getByRole('button', { name: 'Usar', exact: true }).click()
  await expect(page.getByRole('timer')).toHaveText(/^(35:00|34:5\d)$/)
  await expect(page.getByRole('radio', { name: '45 y 15' })).toBeChecked()
  await page.getByRole('radio', { name: 'Libre' }).click()
  await expect(page.getByRole('timer')).toHaveText(/^10:0\d$/)
  await page.getByRole('button', { name: 'Terminar', exact: true }).click()
  await page.goto('/estudio')
  await page.getByRole('button', { name: 'Corregir Repaso de neurología' }).click()
  await page.getByLabel('Minutos estudiados').fill('25')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect.poll(() => e.datos.sesiones[0]!.correccion).toBe(25)
  expect(e.datos.sesiones[0]!.asignatura).toBe('Neurología')
})

test('en prácticas no se ofrece, y con otro dispositivo manda la última', async ({ page }) => {
  const t = Date.parse('2027-01-13T09:00:00Z')
  const otra = { ...pausar(empezar({ titulo: 'Asma', categoria: 'estudio', asignatura: 'Neumología', evento_id: null }, '50-10', t), t + 600_000), version: 1 }
  const e = await montar(page, { dentro: dentro(), hora: '2027-01-13T10:00:00Z', datos: { eventos: [{ ...nuevoEvento({ titulo: 'Prácticas', categoria: 'practicas', minutos: 390, inicio: '2027-01-13T07:00:00Z' }), version: 1 }] } })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Prácticas/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Concentrarme' })).toHaveCount(0)
  e.datos = { ...e.datos, sesiones: [otra] }
  await pasan(page, 6)
  await page.getByRole('link', { name: 'Seguir estudiando' }).click()
  await expect(page.getByRole('timer')).toHaveText('40:00')
  await expect(page.getByText('en pausa')).toBeVisible()
})
