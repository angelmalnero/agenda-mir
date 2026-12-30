import { describe, expect, it } from 'vitest'
import { aplicar, poner } from '../../src/compartido/cambios'
import { acabar, asignaturaDe, cambiarRitmo, descansar, empezar, estadoDe, minutosDeSesion, otroBloque, pausar, porDia, resumenEstudio, seguir } from '../../src/compartido/concentracion'
import { aInstante } from '../../src/compartido/tiempo'
import type { Sesion } from '../../src/compartido/valores'
import { datos } from './agenda.test'

const T0 = aInstante('2027-01-13', 16 * 60), M = 60_000
const plan = { titulo: 'Valvulopatías', categoria: 'estudio', asignatura: 'Cardiología', evento_id: null }
const nueva = (ritmo = '50-10', t = T0) => empezar(plan, ritmo, t)
const fase = (s: Sesion, t: number) => estadoDe(s, t).fase

describe('el contador', () => {
  it('sale de la hora guardada, aunque la app haya estado cerrada', () => {
    const e = estadoDe(nueva(), T0 + 20 * M)
    expect(e).toEqual({ fase: 'foco', llevado: 20 * M, objetivo: 50 * M, avisa: T0 + 50 * M })
  })
  it('una pausa larga no suma, y al seguir retoma donde estaba', () => {
    let s = pausar(nueva(), T0 + 20 * M)
    expect(estadoDe(s, T0 + 300 * M)).toMatchObject({ fase: 'pausa', llevado: 20 * M, avisa: null })
    s = seguir(s, T0 + 300 * M)
    expect(estadoDe(s, T0 + 310 * M)).toMatchObject({ fase: 'foco', llevado: 30 * M, avisa: T0 + 330 * M })
    expect(minutosDeSesion(acabar(s, T0 + 310 * M), T0 + 900 * M)).toBe(30)
  })
  it('si el bloque acaba con la app cerrada, no cuenta de más', () => {
    const s = nueva(), tarde = T0 + 240 * M
    expect(estadoDe(s, tarde)).toMatchObject({ fase: 'hecho', llevado: 50 * M, avisa: null })
    expect(minutosDeSesion(s, tarde)).toBe(50)
    const fin = acabar(s, tarde)
    expect(Date.parse(fin.tramos[0]!.fin!)).toBe(T0 + 50 * M)
  })
  it('el descanso no empieza solo ni suma estudio, y el siguiente bloque tampoco empieza solo', () => {
    let s = nueva()
    expect(fase(s, T0 + 55 * M)).toBe('hecho')
    s = descansar(s, '50-10', T0 + 55 * M)
    expect(estadoDe(s, T0 + 60 * M)).toMatchObject({ fase: 'descanso', llevado: 5 * M, objetivo: 10 * M })
    expect(fase(s, T0 + 200 * M)).toBe('descansado')
    s = otroBloque(s, '50-10', T0 + 200 * M)
    expect(estadoDe(s, T0 + 210 * M)).toMatchObject({ fase: 'foco', llevado: 10 * M })
    expect(minutosDeSesion(s, T0 + 210 * M)).toBe(60)
  })
  it('pausar durante un descanso y otras cosas raras no rompen nada', () => {
    const s = pausar(pausar(nueva(), T0 + 5 * M), T0 + 9 * M)
    expect(s.tramos).toHaveLength(1)
    expect(seguir(seguir(s, T0 + 10 * M), T0 + 11 * M).tramos).toHaveLength(2)
    expect(estadoDe(nueva(), T0 - 3 * M).llevado).toBe(0)
  })
  it('cambiar de ritmo a mitad conserva lo estudiado', () => {
    const s = cambiarRitmo(nueva(), '25-5', T0 + 10 * M)
    expect(estadoDe(s, T0 + 10 * M)).toMatchObject({ fase: 'foco', llevado: 10 * M, objetivo: 25 * M })
    const pasado = cambiarRitmo(nueva(), '25-5', T0 + 40 * M)
    expect(estadoDe(pasado, T0 + 41 * M)).toMatchObject({ fase: 'hecho', llevado: 40 * M })
    expect(minutosDeSesion(pasado, T0 + 90 * M)).toBe(40)
    const libre = cambiarRitmo(nueva(), 'libre', T0 + 40 * M)
    expect(estadoDe(libre, T0 + 70 * M)).toMatchObject({ fase: 'foco', llevado: 70 * M, objetivo: null })
  })
  it('cambiar de ritmo después de una pausa cuenta los dos trozos', () => {
    const s = cambiarRitmo(seguir(pausar(nueva(), T0 + 20 * M), T0 + 30 * M), '25-5', T0 + 32 * M)
    expect(minutosDeSesion(s, T0 + 100 * M)).toBe(25)
  })
  it('en libre, si se olvida, para a las seis horas', () => {
    expect(minutosDeSesion(nueva('libre'), T0 + 3 * 1440 * M)).toBe(360)
    expect(fase(nueva('libre'), T0 + 3 * 1440 * M)).toBe('hecho')
  })
})

describe('horas de estudio', () => {
  it('lo que cruza la medianoche se reparte entre los dos días', () => {
    const s = nueva('50-10', aInstante('2027-01-13', 23 * 60 + 40))
    expect([...porDia(s, aInstante('2027-01-14', 120))]).toEqual([['2027-01-13', 20], ['2027-01-14', 30]])
  })
  it.each([['2027-03-28', 'primavera'], ['2027-10-31', 'otoño']])('el cambio de hora del %s (%s) no inventa ni quita minutos', (dia) => {
    const s = nueva('90-10', aInstante(dia, 90))
    expect([...porDia(s, Date.parse(s.empezada) + 300 * M)]).toEqual([[dia, 90]])
  })
  it('una corrección a mano manda sobre lo medido', () => {
    const s = { ...acabar(nueva('libre'), T0 + 200 * M), correccion: 45 }
    expect(minutosDeSesion(s, T0)).toBe(45)
  })
  it('suma por día y por asignatura', () => {
    const l = [acabar(nueva(), T0 + 30 * M), acabar({ ...nueva('50-10', T0 + 1440 * M), asignatura: null }, T0 + 1450 * M), acabar(nueva('50-10', T0 - 8 * 1440 * M), T0)]
    const r = resumenEstudio(l, '2027-01-11', '2027-01-17', T0 + 5000 * M)
    expect(r.total).toBe(40)
    expect(r.asignaturas).toEqual([['Cardiología', 30], ['Sin asignatura', 10]])
  })
  it('adivina la asignatura por el título o por la última vez', () => {
    expect(asignaturaDe('Test de cardiologia', [])).toBe('Cardiología')
    expect(asignaturaDe('Valvulopatías', [])).toBeNull()
    expect(asignaturaDe('valvulopatias', [nueva()])).toBe('Cardiología')
  })
})

it('solo hay una sesión en marcha: empezar otra acaba la anterior en ese momento', () => {
  const a = nueva(), b = nueva('50-10', T0 + 15 * M)
  const d = aplicar(datos([]), [poner('sesiones', a), poner('sesiones', b)])
  expect(d.sesiones.map((s) => s.acabada)).toEqual([true, false])
  expect(minutosDeSesion(d.sesiones[0]!, T0 + 999 * M)).toBe(15)
})
