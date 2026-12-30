import { describe, expect, it } from 'vitest'
import { aHora, dentroDe, esInvierno, fechaLarga, minutosDelDia } from '../../src/compartido/tiempo'

describe('hora de Madrid', () => {
  it.each([
    ['2027-01-13T15:20:00Z', 980, 'invierno, UTC+1'],
    ['2027-07-13T14:20:00Z', 980, 'verano, UTC+2'],
    ['2027-03-28T00:59:00Z', 119, 'un minuto antes de adelantar el reloj'],
    ['2027-03-28T01:00:00Z', 180, 'de las 2:00 se salta a las 3:00'],
    ['2027-10-31T00:30:00Z', 150, 'primera vez que son las 2:30'],
    ['2027-10-31T01:30:00Z', 150, 'segunda vez que son las 2:30'],
    ['2027-01-12T23:00:00Z', 0, 'medianoche es 0, no 24'],
  ])('%s son %i minutos (%s)', (iso, min) => expect(minutosDelDia(new Date(iso))).toBe(min))
  it('la fecha cambia a medianoche de Madrid, no de UTC', () => {
    expect(fechaLarga(new Date('2027-01-13T15:20:00Z'))).toBe('Miércoles 13 de enero')
    expect(fechaLarga(new Date('2027-01-12T23:30:00Z'))).toBe('Miércoles 13 de enero')
  })
})
it('el tema por horas cruza la medianoche', () => {
  const en = (m: number) => dentroDe(m, '21:30', '07:30')
  expect([en(1289), en(1290), en(0), en(449), en(450), en(720)]).toEqual([false, true, true, true, false, false])
  expect(dentroDe(600, '09:00', '12:00')).toBe(true)
})
it('formatos', () => {
  expect([aHora(480), aHora(980), aHora(5)]).toEqual(['8:00', '16:20', '0:05'])
  expect([esInvierno(new Date('2027-01-13T12:00Z')), esInvierno(new Date('2027-07-13T12:00Z'))]).toEqual([true, false])
})
