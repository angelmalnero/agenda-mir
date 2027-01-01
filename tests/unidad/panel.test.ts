import { describe, expect, it } from 'vitest'
import { CATALOGO, faltaPara, gimnasioDe, haceDe, idDeAnimo, marcarHabito, moverPieza, ocupa, ORIGINAL, panelDe, ponerPieza, quitarPieza, semanaDe, testDeHoy } from '../../src/compartido/panel'
import { AJUSTES_INICIALES, WIDGETS, type Datos, type Pieza } from '../../src/compartido/valores'
import { demoMir } from '../e2e/demo-mir'
import { datos } from './agenda.test'

const HOY = '2027-01-13', AHORA = Date.parse('2027-01-13T15:20:00Z')
const d = (v: Partial<Datos> = {}): Datos => datos([], { ...demoMir(), ...v })

describe('panel', () => {
  const l: Pieza[] = [{ w: 'libre', t: 'S' }, { w: 'netas', t: 'M' }, { w: 'nota', t: 'S' }]
  it('el catálogo los tiene todos y los originales existen', () => {
    expect(new Set(CATALOGO.map((c) => c.w))).toEqual(new Set(WIDGETS))
    expect(CATALOGO).toHaveLength(WIDGETS.length)
  })
  it('mueve, quita y pone sin repetir ni salirse', () => {
    const w = (x: readonly Pieza[]) => x.map((p) => p.w).join()
    expect(w(moverPieza(l, 'nota', 'libre'))).toBe('nota,libre,netas')
    expect(w(moverPieza(l, 'libre', 'nota'))).toBe('netas,nota,libre')
    expect(w(moverPieza(l, 'libre', 1))).toBe('netas,libre,nota')
    expect(w(moverPieza(l, 'libre', -1))).toBe('libre,netas,nota')
    expect(w(moverPieza(l, 'nota', 1))).toBe('libre,netas,nota')
    expect(ponerPieza(l, 'nota', 'pc')).toEqual(l)
    expect(w(quitarPieza(ponerPieza(l, 'compra', 'movil'), 'netas'))).toBe('libre,nota,compra')
  })
  it('cada pantalla tiene el suyo, y lo oculto no sale', () => {
    const a = { ...AJUSTES_INICIALES, panel_pc: l }
    expect(panelDe(a, 'pc')).toEqual(l)
    expect(panelDe(a, 'tablet')).toEqual(ORIGINAL.tablet)
    expect(panelDe({ ...a, ocultas: ['mir'] }, 'pc').map((p) => p.w)).toEqual(['libre', 'nota'])
    expect(panelDe({ ...a, panel_pc: [] }, 'pc')).toEqual([])
    expect([ocupa('S', 'movil'), ocupa('L', 'movil'), ocupa('L', 'pc')]).toEqual([1, 2, 3])
  })
})
describe('lo que enseñan los widgets', () => {
  it('test de hoy', () => {
    expect(testDeHoy(d(), HOY, AHORA)).toMatchObject({ llevas: 0, total: 40, asignatura: 'Cardiología' })
    const t = { ...d().tests[0]!, hecho_en: '2027-01-13T10:00:00Z', total: 20, aciertos: 10, fallos: 5 }
    expect(testDeHoy(d({ tests: [t] }), HOY, AHORA)).toMatchObject({ llevas: 20, total: 40 })
    expect(testDeHoy(d(), '2027-01-17', AHORA)).toMatchObject({ llevas: 0, total: 0, siguiente: null })
  })
  it('cuenta atrás y fechas pasadas', () => {
    expect([faltaPara('2028-01-15', HOY), faltaPara('2027-02-13', HOY), faltaPara('2027-01-14', HOY), faltaPara(HOY, HOY), faltaPara('2027-01-01', HOY)]).toEqual(['12 meses', '31 días', '1 día', 'Es hoy', 'Ya está hecho'])
    expect([haceDe('2027-01-09', HOY), haceDe('2027-01-12', HOY), haceDe('2026-12-26', HOY)]).toEqual(['el sábado', 'ayer', 'el 26 de diciembre'])
  })
  it('gimnasio de la semana', () => {
    const { eventos } = d(), g = gimnasioDe(d({ eventos }), HOY)
    expect(g.veces.map((v) => v.o.fecha)).toEqual(['2027-01-11', '2027-01-13', '2027-01-15'])
    expect(g.frase).toBe('Hoy va el segundo')
    const hechos = g.veces.map((v, i) => ({ id: String(i), version: 1, evento_id: v.o.evento!.id, fecha: v.o.fecha }))
    expect(gimnasioDe(d({ eventos, hechos: hechos.slice(0, 2) }), HOY).frase).toBe('El siguiente, el viernes')
    expect(gimnasioDe(d({ eventos, hechos }), '2027-01-17').frase).toBe('Semana completa')
    expect(gimnasioDe(d({ eventos: [] }), HOY)).toEqual({ veces: [], frase: '' })
  })
  it('la semana enseña lo especial, sin repetir el hito', () => {
    expect(semanaDe(d(), HOY, AHORA).map((x) => x.texto)).toEqual(['Tutoría TFG', 'Índice del TFG', 'Minisimulacro', 'Cumple de Lucía'])
  })
  it('hábitos y ánimo', () => {
    const h = { id: 'x', version: 1, nombre: 'Andar', dias: [1], hechas: ['2027-01-11'], orden: 0 }
    expect(marcarHabito(h, HOY).hechas).toEqual(['2027-01-11', HOY])
    expect(marcarHabito(h, '2027-01-11').hechas).toEqual([])
    expect(idDeAnimo(HOY)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})
