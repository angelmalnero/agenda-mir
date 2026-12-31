import { describe, expect, it } from 'vitest'
import { ocurrencias } from '../../src/compartido/agenda'
import { aplicar } from '../../src/compartido/cambios'
import { aplicarPlan, leerPlan } from '../../src/compartido/plan'
import { aInstante } from '../../src/compartido/tiempo'
import { datos, ev } from './agenda.test'

const HOY = '2027-01-13', ahora = aInstante(HOY, 600)
const corto = (t: string) => leerPlan(t, [], HOY).lineas.map((x) => [x.asignatura, x.tema, x.fecha, x.hora])

describe('leer el plan de la academia', () => {
  it('una lista con títulos', () => {
    expect(corto('Cardiología:\n- Insuficiencia cardiaca, 14/01\n2) Arritmias (15 de enero)\n\nneurologia\n• Ictus')).toEqual([
      ['Cardiología', 'Insuficiencia cardiaca', '2027-01-14', null], ['Cardiología', 'Arritmias', '2027-01-15', null], ['Neurología', 'Ictus', null, null]])
  })
  it('un CSV con cabecera, comillas y punto y coma', () => {
    expect(corto('Fecha;Asignatura;Tema;Hora\n14/01/2027;Cardiología;"Valvulopatías; soplos";16:00')).toEqual([['Cardiología', 'Valvulopatías; soplos', '2027-01-14', '16:00']])
    expect(corto('asignatura,tema\nDigestivo,"Hígado, vías"')).toEqual([['Digestivo', 'Hígado, vías', null, null]])
  })
  it('una tabla pegada sin cabecera', () => {
    expect(corto('Cardiología\tArritmias\t2027-01-20\nInventada\tUno\t21/1/27')).toEqual([['Cardiología', 'Arritmias', '2027-01-20', null], ['Inventada', 'Uno', '2027-01-21', null]])
  })
  it('sin año elige el que toca y no acepta fechas imposibles', () => {
    expect(corto('Cardiología:\n- A 20/12\n- B 3 sep\n- C 31/02').map((x) => x[2])).toEqual(['2027-12-20', '2027-09-03', null])
    expect(leerPlan('Cardiología:\n- A 5/01', [], '2026-12-31').lineas[0]!.fecha).toBe('2027-01-05')
  })
  it('un simulacro con fecha no se mete dentro de la asignatura', () => {
    expect(corto('Cardiología:\n- Sábado 16/01 9:30 Minisimulacro')).toEqual([[null, 'Minisimulacro', '2027-01-16', '09:30']])
  })
  it('cuenta lo que no entiende, sin inventar', () => expect(leerPlan('Hola\nQué tal', [], HOY)).toEqual({ lineas: [], sueltas: 2 }))
})

describe('guardar el plan', () => {
  const T = 'Cardiología:\n- Insuficiencia cardiaca, 14/01\n- Arritmias, 14/01\n- Soplos, 02/01\n16/01 9:30 Minisimulacro'
  const d = datos([ev('Prácticas', 'practicas', '2027-01-11', '08:00', 390, { regla: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' })])
  const r = aplicarPlan(d, leerPlan(T, [], HOY).lineas, true, ahora), n = aplicar(d, r.cambios)
  it('añade temas y busca huecos sin pisar nada; lo pasado no va a la agenda', () => {
    expect(r).toMatchObject({ asignaturas: 1, temas: 3, enAgenda: 3, sinHueco: [] })
    const o = ocurrencias(n, '2027-01-14', '2027-01-14')
    expect(o).toHaveLength(3)
    for (const [k, x] of o.entries()) for (const y of o.slice(k + 1)) expect(x.fin <= y.inicio || y.fin <= x.inicio).toBe(true)
    expect(ocurrencias(n, '2027-01-16', '2027-01-16')[0]).toMatchObject({ titulo: 'Minisimulacro', categoria: { id: 'simulacro' }, inicio: aInstante('2027-01-16', 570) })
  })
  it('importarlo dos veces no duplica', () => expect(aplicarPlan(n, leerPlan(T, n.asignaturas, HOY).lineas, true, ahora).cambios).toEqual([]))
  it('conserva los temas ya vistos', () => {
    const visto = { ...n, asignaturas: n.asignaturas.map((a) => ({ ...a, temas: a.temas.map((t) => ({ ...t, vistas: { 1: HOY } })) })) }
    const m = aplicar(visto, aplicarPlan(visto, leerPlan('Cardiología:\n- Endocarditis', visto.asignaturas, HOY).lineas, true, ahora).cambios)
    expect(m.asignaturas[0]!.temas.map((t) => Object.keys(t.vistas).length)).toEqual([1, 1, 1, 0])
  })
  it('sin fechas no toca la agenda', () => expect(aplicarPlan(d, leerPlan(T, [], HOY).lineas, false, ahora).enAgenda).toBe(0))
})
