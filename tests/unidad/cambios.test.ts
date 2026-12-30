import { describe, expect, it } from 'vitest'
import { ocurrencias } from '../../src/compartido/agenda'
import { aplicar, aplicarPlantilla, borrarEvento, deshacer, editarEvento, poner, type Cambio } from '../../src/compartido/cambios'
import { aflojar, choques } from '../../src/compartido/reparto'
import { aInstante, diaSemana, horaDe, hoyEn } from '../../src/compartido/tiempo'
import type { Datos, Plantilla } from '../../src/compartido/valores'
import { datos, ev, miercoles } from './agenda.test'

const serie = () => ({ ...ev('Clase', 'clase', '2027-01-11', '16:00', 60, { regla: 'FREQ=WEEKLY;BYDAY=MO,TH', excepciones: ['2027-01-21'] }), version: 1 })
const veces = (d: Datos, hasta = '2027-01-31') => ocurrencias(d, '2027-01-11', hasta).map((o) => `${o.fecha.slice(8)} ${horaDe(o.inicio)} ${o.titulo}`)
const alas = (f: string, h: number) => new Date(aInstante(f, h * 60)).toISOString()
const ANTES = ['11 16:00 Clase', '14 16:00 Clase', '18 16:00 Clase', '25 16:00 Clase', '28 16:00 Clase']

describe('editar una serie', () => {
  const prueba = (c: (d: Datos) => Cambio[]) => {
    const d = datos([serie()])
    expect(veces(d)).toEqual(ANTES)
    const cambios = c(d), n = aplicar(d, cambios)
    // Deshacer siempre vuelve exactamente a lo de antes.
    expect(veces(aplicar(n, deshacer(d, cambios)))).toEqual(ANTES)
    return veces(n)
  }
  it('solo este', () => {
    expect(prueba((d) => editarEvento(d.eventos, d.eventos[0]!, '2027-01-18', { titulo: 'Repaso', inicio: alas('2027-01-19', 18) })))
      .toEqual(['11 16:00 Clase', '14 16:00 Clase', '19 18:00 Repaso', '25 16:00 Clase', '28 16:00 Clase'])
  })
  it('este y los siguientes', () => {
    expect(prueba((d) => editarEvento(d.eventos, d.eventos[0]!, '2027-01-18', { inicio: alas('2027-01-18', 9) }, 'siguientes')))
      .toEqual(['11 16:00 Clase', '14 16:00 Clase', '18 9:00 Clase', '25 9:00 Clase', '28 9:00 Clase'])
  })
  it('todos, también al cambiar de día', () => {
    expect(prueba((d) => editarEvento(d.eventos, d.eventos[0]!, '2027-01-18', { inicio: alas('2027-01-19', 17) }, 'todos')))
      .toEqual(['12 17:00 Clase', '15 17:00 Clase', '19 17:00 Clase', '26 17:00 Clase', '29 17:00 Clase'])
  })
  it('cambiar los días de la repetición', () => {
    expect(prueba((d) => editarEvento(d.eventos, d.eventos[0]!, '2027-01-11', { regla: 'FREQ=WEEKLY;BYDAY=TU' }, 'todos'))).toEqual(['12 16:00 Clase', '19 16:00 Clase', '26 16:00 Clase'])
  })
  it('borrar este, los siguientes o todos', () => {
    expect(prueba((d) => borrarEvento(d.eventos, d.eventos[0]!, '2027-01-14'))).toEqual(ANTES.filter((x) => !x.startsWith('14')))
    expect(prueba((d) => borrarEvento(d.eventos, d.eventos[0]!, '2027-01-18', 'siguientes'))).toEqual(ANTES.slice(0, 2))
    expect(prueba((d) => borrarEvento(d.eventos, d.eventos[0]!, '2027-01-18', 'todos'))).toEqual([])
  })
  it('una vez cambiada aparte sigue a su serie', () => {
    let d = datos([serie()])
    d = aplicar(d, editarEvento(d.eventos, d.eventos[0]!, '2027-01-25', { titulo: 'Suelta' }))
    const partida = aplicar(d, editarEvento(d.eventos, d.eventos[0]!, '2027-01-18', { minutos: 30 }, 'siguientes'))
    const nueva = partida.eventos.find((e) => e.regla && !e.hasta)!
    expect(partida.eventos.find((e) => e.titulo === 'Suelta')!.serie_id).toBe(nueva.id)
    expect(veces(aplicar(partida, borrarEvento(partida.eventos, nueva, '2027-01-18', 'todos')))).toEqual(ANTES.slice(0, 2))
  })
})

describe('plantillas', () => {
  const b = (dia: number, inicio: string, titulo: string) => ({ dia, inicio, titulo, minutos: 60, categoria: 'estudio', lugar: null })
  const normal: Plantilla = { id: crypto.randomUUID(), version: 1, nombre: 'Prácticas', bloques: [b(1, '08:00', 'P'), b(3, '08:00', 'P')] }
  const vacas: Plantilla = { id: crypto.randomUUID(), version: 1, nombre: 'Vacaciones', bloques: [b(2, '12:00', 'V')] }
  it('la segunda interrumpe a la primera solo en sus fechas y respeta lo puesto a mano', () => {
    let d = datos([ev('Mío', 'otro', '2027-01-20', '10:00', 30)])
    d = aplicar(d, aplicarPlantilla(d.eventos, normal, '2027-01-11', '2027-02-07'))
    const antes = veces(d)
    const c = aplicarPlantilla(d.eventos, vacas, '2027-01-18', '2027-01-24')
    const n = aplicar(d, c)
    expect(veces(n)).toEqual(['11 8:00 P', '13 8:00 P', '19 12:00 V', '20 10:00 Mío', '25 8:00 P', '27 8:00 P'])
    expect(veces(aplicar(n, deshacer(d, c)))).toEqual(antes)
  })
})

describe('Hoy no llego', () => {
  const AHORA = aInstante('2027-01-13', 16 * 60 + 20)
  const d = datos(miercoles())
  const p = aflojar(d, AHORA)
  const n = aplicar(d, p.cambios)
  it('deja lo fijo y un test corto', () => {
    expect(p.quedan.map((q) => [q.titulo, horaDe(q.inicio), q.minutos])).toEqual([['Test de Cardiología', '17:45', 25], ['Cena con Marta', '21:00', 105]])
    expect(p.mueven.map((m) => [m.titulo, m.parte, m.minutos])).toEqual([['Valvulopatías', 'resto', 70], ['Test de Cardiología', 'resto', 20], ['Gimnasio, pierna', 'todo', 60]])
    expect(p.recupera).toBe(150)
  })
  it('el reparto cae en huecos reales, sin pisarse, en otro día y nunca en el libre', () => {
    for (const m of p.mueven) { expect(hoyEn(m.a!.inicio) > '2027-01-13').toBe(true); expect(diaSemana(hoyEn(m.a!.inicio))).not.toBe(7) }
    for (let i = 13; i < 21; i++) expect(choques(ocurrencias(n, `2027-01-${i}`, `2027-01-${i}`))).toEqual([])
  })
  it('no pierde ni un minuto', () => {
    const total = (x: Datos) => ocurrencias(x, '2027-01-13', '2027-01-20').filter((o) => o.categoria.id !== 'practicas').reduce((s, o) => s + o.evento!.minutos, 0)
    expect(total(n)).toBe(total(d))
  })
  it('se deshace', () => expect(veces(aplicar(n, deshacer(d, p.cambios)))).toEqual(veces(d)))
  it('ella elige qué se mueve y adónde', () => {
    const gym = aflojar(d, AHORA).mueven.at(-1)!
    const q = aflojar(d, AHORA, new Set([gym.clave]), new Map([[gym.clave, gym.opciones[1]!]]))
    expect(q.mueven.map((m) => m.titulo)).toEqual(['Gimnasio, pierna'])
    expect(q.mueven[0]!.a!.inicio).toBe(gym.opciones[1]!.inicio)
    expect(q.quedan).toHaveLength(3)
  })
  it('sin sitio, se queda y lo dice', () => {
    const lleno = datos([ev('Test', 'test', '2027-01-13', '18:00', 30), ev('Gym', 'gimnasio', '2027-01-13', '19:00', 60), ev('Todo', 'otro', '2027-01-14', '7:00', 1000, { regla: 'FREQ=DAILY' })])
    const r = aflojar(lleno, AHORA)
    expect(r.mueven).toMatchObject([{ titulo: 'Gym', a: null }])
    expect(r.cambios).toEqual([])
  })
  it('parte las preguntas de un test', () => {
    const r = aflojar(datos([ev('Test, 40 preguntas', 'test', '2027-01-13', '18:00', 45)]), AHORA)
    expect([r.quedan[0]!.titulo, r.mueven[0]!.titulo]).toEqual(['Test, 20 preguntas', 'Test, 20 preguntas'])
  })
})

it('aplicar no toca los datos de partida', () => {
  const d = datos([]), e = ev('x', 'otro', '2027-01-13', '10:00', 30)
  expect(aplicar(d, [poner('eventos', e)]).eventos[0]).toMatchObject({ version: 1 })
  expect(d.eventos).toEqual([])
})
