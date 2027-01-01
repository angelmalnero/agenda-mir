import { describe, expect, it } from 'vitest'
import { buscarHuecos, calcularDia, encaja, fechasDe, minutosDe, ocurrencias, restar } from '../../src/compartido/agenda'
import { nuevoEvento } from '../../src/compartido/cambios'
import { aInstante, horaDe, local, sumarReloj } from '../../src/compartido/tiempo'
import { AJUSTES_INICIALES, CATEGORIAS_INICIALES, PERFIL_INICIAL, type Datos, type Evento, SIN_MIR, SIN_VIDA } from '../../src/compartido/valores'

export const ev = (titulo: string, categoria: string, fecha: string, hora: string, minutos: number, v: Partial<Evento> = {}): Evento =>
  nuevoEvento({ titulo, categoria, minutos, inicio: new Date(aInstante(fecha, +hora.split(':')[0]! * 60 + +hora.split(':')[1]!)).toISOString(), ...v })
export const datos = (eventos: Evento[], v: Partial<Datos> = {}): Datos => ({ ajustes: AJUSTES_INICIALES, categorias: [...CATEGORIAS_INICIALES], eventos, prioridades: [], ...SIN_MIR, ...SIN_VIDA, plantillas: [], pausas: [], sesiones: [], apuntes: [], perfil: PERFIL_INICIAL, ...v })
const sinComer = { ajustes: { ...AJUSTES_INICIALES, comidas: [] } }
const X = '2027-01-13'
/** El miércoles de la maqueta aprobada. */
export const miercoles = () => [
  ev('Prácticas', 'practicas', '2027-01-11', '8:00', 390, { regla: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' }),
  ev('Valvulopatías', 'estudio', X, '16:00', 90), ev('Test de Cardiología', 'test', X, '17:45', 45),
  ev('Gimnasio, pierna', 'gimnasio', X, '19:00', 60), ev('Cena con Marta', 'quedada', X, '21:00', 105),
]

describe('tiempo libre', () => {
  it('da lo mismo que el diseño: 2 h 30 min y lo más largo a las 20:00', () => {
    const d = calcularDia(datos(miercoles()), X, aInstante(X, 16 * 60 + 20))
    expect(d.huecos.map((h) => `${horaDe(h.inicio)}-${horaDe(h.fin)}`)).toEqual(['17:30-17:45', '18:30-19:00', '20:00-21:00', '22:45-23:30'])
    expect(d.libre).toBe(150)
    expect(horaDe(d.mayor!.inicio)).toBe('20:00')
  })
  it('un día vacío es todo libre menos las comidas', () => {
    expect(calcularDia(datos([]), X).libre).toBe(16 * 60 - 45 - 30)
    expect(calcularDia(datos([], sinComer), X).libre).toBe(16 * 60)
  })
  it('los solapes no se restan dos veces', () => {
    const d = calcularDia(datos([ev('a', 'otro', X, '10:00', 120), ev('b', 'otro', X, '11:00', 120), ev('c', 'otro', X, '11:15', 15)], sinComer), X)
    expect(d.libre).toBe(16 * 60 - 180)
  })
  it('lo que cruza la medianoche cuenta en los dos días', () => {
    const d = datos([ev('Fiesta', 'quedada', X, '22:00', 11 * 60)], sinComer)
    expect(calcularDia(d, X).libre).toBe(16 * 60 - 90)
    expect(calcularDia(d, '2027-01-14').libre).toBe(16 * 60 - 90)
  })
  it('resta el desplazamiento y el margen', () => {
    const e = [ev('Café', 'quedada', X, '18:00', 60, { viaje: 20 })]
    expect(calcularDia(datos(e, sinComer), X).libre).toBe(16 * 60 - 100)
    expect(calcularDia(datos(e, { ajustes: { ...sinComer.ajustes, margen: 10 } }), X).libre).toBe(16 * 60 - 110)
  })
  it('una comida pisada por otra cosa no resta de más', () => {
    expect(calcularDia(datos([ev('Cena', 'quedada', X, '21:00', 105)]), X).libre).toBe(16 * 60 - 45 - 105)
  })
  it('acostarse pasada la medianoche alarga ese día', () => {
    const ajustes = { ...sinComer.ajustes, dormir: '01:00' }
    expect(calcularDia(datos([], { ajustes }), X).libre).toBe(17.5 * 60)
    expect(calcularDia(datos([ev('x', 'otro', '2027-01-14', '0:00', 30)], { ajustes }), X).libre).toBe(17 * 60)
  })
  it('un día terminado no tiene tiempo libre', () => expect(calcularDia(datos([]), X, aInstante(X, 1439)).libre).toBe(0))
  it('restar deja solo los trozos libres', () => {
    expect(restar({ inicio: 0, fin: 100 }, [{ inicio: -5, fin: 10 }, { inicio: 40, fin: 50 }, { inicio: 90, fin: 200 }])).toEqual([{ inicio: 10, fin: 40 }, { inicio: 50, fin: 90 }])
  })
})

describe('repeticiones', () => {
  const p = ev('Prácticas', 'practicas', '2027-01-11', '8:00', 390, { regla: 'FREQ=WEEKLY;BYDAY=MO,WE', hasta: '2027-01-27', excepciones: ['2027-01-18'] })
  it('respeta días, final y excepciones', () => {
    expect(fechasDe(p, '2027-01-01', '2027-03-01')).toEqual(['2027-01-11', '2027-01-13', '2027-01-20', '2027-01-25', '2027-01-27'])
  })
  it('las pausas quitan solo sus categorías', () => {
    const pausa = { id: 'v', version: 1, nombre: 'Vacaciones', desde: '2027-01-12', hasta: '2027-01-24', categorias: ['practicas'] }
    expect(fechasDe(p, '2027-01-01', '2027-03-01', [pausa])).toEqual(['2027-01-11', '2027-01-25', '2027-01-27'])
    expect(fechasDe({ ...p, categoria: 'estudio' }, '2027-01-01', '2027-01-14', [pausa])).toHaveLength(2)
  })
  it('cada dos semanas mantiene el turno', () => {
    expect(fechasDe({ ...p, regla: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO', hasta: null, excepciones: [] }, '2027-01-12', '2027-02-10')).toEqual(['2027-01-25', '2027-02-08'])
  })
})

describe('cambio de hora', () => {
  // En 2027: 28 de marzo (de 2:00 a 3:00) y 31 de octubre (de 3:00 a 2:00).
  it('las series siguen a la misma hora de reloj', () => {
    const d = datos([ev('Clase', 'clase', '2027-03-25', '16:00', 60, { regla: 'FREQ=DAILY' })])
    const o = ocurrencias(d, '2027-03-27', '2027-03-29')
    expect(o.map((x) => horaDe(x.inicio))).toEqual(['16:00', '16:00', '16:00'])
    expect(o[1]!.inicio - o[0]!.inicio).toBe(23 * 3_600_000)
  })
  it('el día tiene una hora menos o una más', () => {
    const ajustes = { ...sinComer.ajustes, despertar: '00:00', dormir: '23:59' }
    expect(calcularDia(datos([], { ajustes }), '2027-03-28').libre).toBe(23 * 60 - 1)
    expect(calcularDia(datos([], { ajustes }), '2027-10-31').libre).toBe(25 * 60 - 1)
  })
  it('ida y vuelta de todas las horas del año', () => {
    for (const f of ['2027-03-27', '2027-03-28', '2027-03-29', '2027-10-30', '2027-10-31', '2027-11-01']) {
      for (let m = 0; m < 1440; m += 15) {
        if (f === '2027-03-28' && m >= 120 && m < 180) continue
        expect(local(aInstante(f, m)), `${f} ${m}`).toEqual({ fecha: f, min: m })
      }
    }
    expect(local(aInstante('2027-03-28', 150))).toEqual({ fecha: '2027-03-28', min: 210 })
    expect(horaDe(sumarReloj(aInstante('2027-10-30', 23 * 60), 480))).toBe('7:00')
  })
})

describe('buscar sitio', () => {
  const ahora = aInstante(X, 16 * 60 + 20)
  it('no pone dos cosas de esfuerzo 5 seguidas si hay alternativa', () => {
    const d = datos([ev('Estudio', 'estudio', '2027-01-14', '7:30', 13.5 * 60), ev('Estudio', 'estudio', '2027-01-15', '16:00', 60)], sinComer)
    const h = buscarHuecos(d, { minutos: 60, esfuerzo: 5, desde: '2027-01-14', dias: 2, ahora })
    expect(h[0]!.fecha).toBe('2027-01-15')
  })
  it('deja libre el día libre', () => {
    expect(buscarHuecos(datos([]), { minutos: 60, esfuerzo: 3, desde: '2027-01-17', dias: 1, ahora, respetarLibres: true })).toEqual([])
  })
  it('todo hueco propuesto cabe de verdad, con su viaje', () => {
    const d = datos(miercoles())
    for (const h of buscarHuecos(d, { minutos: 40, esfuerzo: 3, viaje: 10, desde: X, dias: 7, ahora })) {
      expect(encaja(d, { ...h, viaje: 10, esfuerzo: 3 }, ahora)).toMatchObject({ cabe: true })
      expect(minutosDe(h)).toBe(40)
    }
  })
  it('explica por qué no cabe y propone otra hora', () => {
    const t = (h: number, m: number) => ({ inicio: aInstante(X, h * 60), fin: aInstante(X, h * 60 + m), viaje: 0, esfuerzo: 2 })
    const d = datos(miercoles())
    const pisa = encaja(d, t(19, 60), ahora)
    expect(pisa).toMatchObject({ cabe: false, motivo: 'pisa', con: { titulo: 'Gimnasio, pierna' } })
    expect(!pisa.cabe && horaDe(pisa.alternativa!.inicio)).toBe('20:00')
    expect(encaja(d, { ...t(20, 45), viaje: 20 }, ahora)).toMatchObject({ cabe: false, motivo: 'viaje' })
    expect(encaja(datos([]), t(23, 90), ahora)).toMatchObject({ cabe: false, motivo: 'sueno' })
    expect(encaja(d, t(20, 60), ahora)).toMatchObject({ cabe: true, anterior: { titulo: 'Gimnasio, pierna' } })
  })
})
