import { describe, expect, it } from 'vitest'
import { aplicar } from '../../src/compartido/cambios'
import { aciertoDe, campana, completa, conComa, estadoVuelta, hitosDesde, idDeVez, marcarTemas, netas, porApuntar, preguntasDe, proponerRepasos, repasado, simulacroNuevo, teclear, terminada, testNuevo, tituloResultado } from '../../src/compartido/mir'
import { ocurrencias } from '../../src/compartido/agenda'
import { aInstante } from '../../src/compartido/tiempo'
import { PERFIL_INICIAL, type Asignatura, type ErrorMir, type Simulacro } from '../../src/compartido/valores'
import { datos, ev } from './agenda.test'

const asig = (nombre: string, temas: number, vistos = 0, fecha = '2027-01-05'): Asignatura => ({
  id: crypto.randomUUID(), version: 1, nombre, peso: null, dificultad: null, orden: 0, repaso: null, repasos: 0,
  temas: Array.from({ length: temas }, (_, i) => ({ nombre: `Tema ${i + 1}`, vistas: i < vistos ? { 1: fecha } : {} as Record<string, string> })),
})
const sim = (fecha: string, aciertos: number, fallos: number, v: Partial<Simulacro> = {}): Simulacro => ({
  id: crypto.randomUUID(), version: 1, evento_id: null, titulo: 'Minisimulacro', fecha, preguntas: 100, aciertos, fallos, percentil: null, puesto: null, participantes: null, por_asignatura: {}, cerrado: true, ...v,
})
const error = (concepto: string, veces: number): ErrorMir => ({ id: crypto.randomUUID(), version: 1, asignatura: null, concepto, motivo: 'dude', nota: null, veces, simulacro_id: null, test_id: null, fecha: '2027-01-16', repaso: null, repasos: 0 })
const INTERVALOS = [1, 7, 21, 60]

describe('netas y teclado', () => {
  it('un fallo resta un tercio', () => {
    expect(conComa(netas(29, 8))).toBe('26,3')
    expect(netas(61, 27)).toBe(52)
    expect(conComa(netas(0, 1))).toBe('-0,3')
  })
  it('nunca pasa del máximo', () => {
    expect(teclear(teclear(null, 2, 40), 9, 40)).toBe(29)
    expect(teclear(4, 1, 40)).toBe(4)
    expect(teclear(null, 9, 5)).toBeNull()
  })
  it('sabe cuándo ya no caben más cifras', () => {
    expect([completa(29, 40), completa(4, 40), completa(5, 40), completa(null, 40), completa(0, 40), completa(61, 100), completa(100, 100)]).toEqual([true, false, true, false, false, true, true])
  })
  it('lee las preguntas del título sin confundir el número de un simulacro', () => {
    expect([preguntasDe('Test, 40 preguntas'), preguntasDe('Test 25'), preguntasDe('Simulacro 12'), preguntasDe('Minisimulacro de 100 preguntas'), preguntasDe('Test de Cardiología')]).toEqual([40, 25, null, 100, null])
  })
})

describe('lo que falta por apuntar', () => {
  const T = ev('Test de Cardiología', 'test', '2027-01-13', '17:45', 45, { regla: 'FREQ=DAILY' })
  const d = datos([T, ev('Minisimulacro', 'simulacro', '2027-01-16', '09:30', 150)])
  const a = (f: string, h: number) => aInstante(f, h * 60)
  it('aparece al acabar el bloque, no antes', () => {
    expect(porApuntar(d, a('2027-01-13', 18))).toHaveLength(0)
    expect(porApuntar(d, a('2027-01-13', 19))).toMatchObject([{ tipo: 'test', fecha: '2027-01-13', luego: false }])
  })
  it('a los dos días ya no insiste', () => {
    expect(porApuntar(d, a('2027-01-15', 12)).map((x) => x.fecha)).toEqual(['2027-01-14'])
  })
  it('cada vez de una serie tiene su identificador, igual en todos los dispositivos', () => {
    expect(idDeVez(T.id, '2027-01-13')).toBe(idDeVez(T.id, '2027-01-13'))
    expect(idDeVez(T.id, '2027-01-13')).not.toBe(idDeVez(T.id, '2027-01-14'))
    expect(idDeVez(T.id, '2027-01-13')).toMatch(/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/)
  })
  it('una vez apuntado, o descartado, desaparece', () => {
    const t = testNuevo(d, { titulo: T.titulo, evento: T.id, fecha: '2027-01-13', cuando: a('2027-01-13', 19) })
    expect(t).toMatchObject({ asignatura: 'Cardiología', total: 40, estado: 'pendiente' })
    expect(porApuntar({ ...d, tests: [t] }, a('2027-01-13', 19))).toMatchObject([{ luego: true }])
    expect(porApuntar({ ...d, tests: [{ ...t, estado: 'descartado' }] }, a('2027-01-13', 19))).toEqual([])
    expect(porApuntar({ ...d, tests: [{ ...t, estado: 'hecho', aciertos: 3, fallos: 2 }] }, a('2027-01-13', 19))).toEqual([])
  })
  it('el simulacro sale con sus preguntas y se quita al cerrarlo', () => {
    const [p] = porApuntar(d, a('2027-01-16', 13)).filter((x) => x.tipo === 'simulacro')
    const o = ocurrencias(d, '2027-01-16', '2027-01-16').find((x) => x.categoria.id === 'simulacro')!
    const s = simulacroNuevo(d, o)
    expect(s).toMatchObject({ id: p!.id, preguntas: 100 })
    expect(porApuntar({ ...d, simulacros: [{ ...s, cerrado: true }] }, a('2027-01-16', 13)).some((x) => x.tipo === 'simulacro')).toBe(false)
  })
})

describe('vueltas y repasos', () => {
  const V = [{ id: crypto.randomUUID(), version: 1, numero: 1, desde: '2027-01-01', hasta: '2027-03-31' }]
  const e = (l: Asignatura[], hoy: string, vueltas = V) => estadoVuelta({ asignaturas: l, vueltas, perfil: PERFIL_INICIAL }, hoy)
  it('sin fechas no opina sobre el ritmo', () => expect(e([asig('A', 10, 1)], '2027-01-13', []).ritmo).toBe('sin-fechas'))
  it('compara lo hecho con lo que toca', () => {
    expect(e([asig('A', 10, 2)], '2027-01-13')).toMatchObject({ ritmo: 'a-tiempo', real: 1, vistos: 2 })
    expect(e([asig('A', 100, 2)], '2027-03-20').ritmo).toBe('justo')
    expect(e([asig('A', 3, 3)], '2027-03-20')).toMatchObject({ ritmo: 'hecha', hechas: 1 })
  })
  it('pasada la fecha final no divide por cero', () => expect(e([asig('A', 10, 2)], '2027-05-01')).toMatchObject({ ritmo: 'justo', necesario: 56 }))
  it('acabar una asignatura pone el primer repaso, y desmarcar lo quita', () => {
    const a = marcarTemas(asig('A', 3, 2), [2], 1, true, '2027-01-13', INTERVALOS)
    expect(terminada(a, 1)).toBe(true)
    expect(a.repaso).toBe('2027-01-14')
    expect(marcarTemas(a, [2], 1, false, '2027-01-13', INTERVALOS)).toMatchObject({ repaso: null })
    expect(terminada(a, 2)).toBe(false)
  })
  it('los repasos se van separando y al final se acaban', () => {
    let a = { repaso: '2027-01-14' as string | null, repasos: 0 }
    const fechas = []
    for (let i = 0; i < 4; i++) { a = repasado(a, '2027-01-14', INTERVALOS); fechas.push(a.repaso) }
    expect(fechas).toEqual(['2027-01-21', '2027-02-04', '2027-03-15', null])
  })
  it('acierto por asignatura, con tests de distinto tamaño', () => {
    const t = (aciertos: number, total: number, asignatura = 'Cardiología') => ({ id: crypto.randomUUID(), version: 1, evento_id: null, sesion_id: null, asignatura, hecho_en: '2027-01-10T10:00:00Z', total, aciertos, fallos: 0, estado: 'hecho' as const })
    expect(aciertoDe('Cardiología', [t(10, 10), t(10, 30), t(0, 40, 'Digestivo')])).toBe(50)
    expect(aciertoDe('Neurología', [])).toBeNull()
  })
})

describe('simulacros', () => {
  it('no compara los que tienen distinto número de preguntas', () => {
    const s = sim('2027-01-16', 61, 27)
    expect(tituloResultado(s, [sim('2027-01-09', 150, 30, { preguntas: 200 }), s], 3).titulo).toBe('Simulacro cerrado')
    expect(tituloResultado(s, [sim('2027-01-09', 55, 27), s], 3)).toEqual({ titulo: 'Tu mejor resultado', detalle: '6 netas más que el anterior', celebra: true })
  })
  it('si baja, lo dice tranquila', () => {
    const s = sim('2027-01-16', 50, 30)
    expect(tituloResultado(s, [sim('2027-01-09', 55, 27), s], 3)).toEqual({ titulo: 'Ya sabes qué repasar', detalle: '6 netas menos que el anterior', celebra: false })
  })
  it('la campana sitúa el percentil', () => {
    expect(campana(50, 100, 50).punto[0]).toBeCloseTo(50, 3)
    expect(campana(84.13, 100, 50).punto[0]).toBeCloseTo(50 + 100 / 5.8, 1)
    for (const p of [0, 1, 99, 100]) { const [x, y] = campana(p, 100, 50).punto; expect(x >= 0 && x <= 100 && y >= 0 && y <= 50).toBe(true) }
  })
  it('coloca los repasos en huecos distintos, sin pisar nada ni usar el día libre', () => {
    const d = datos([ev('Prácticas', 'practicas', '2027-01-11', '08:00', 390, { regla: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' })])
    const errores = [error('Estenosis aórtica', 1), error('Síndrome nefrótico', 3), error('Cetoacidosis', 2)]
    const con = { ...d, errores }, ahora = aInstante('2027-01-16', 800)
    const { repasos, cambios } = proponerRepasos(con, errores, ahora)
    expect(repasos.map((r) => [r.titulo, r.minutos])).toEqual([['Síndrome nefrótico', 40], ['Cetoacidosis', 25], ['Estenosis aórtica', 20]])
    const n = aplicar(con, cambios), o = ocurrencias(n, '2027-01-17', '2027-01-24')
    expect(o.filter((x) => x.fecha === '2027-01-17')).toEqual([])
    for (const [k, x] of o.entries()) for (const y of o.slice(k + 1)) expect(x.fin <= y.inicio || y.fin <= x.inicio).toBe(true)
    // Cerrarlo otra vez cambia los repasos, no los duplica.
    expect(aplicar(n, proponerRepasos(n, n.errores, ahora).cambios).eventos).toHaveLength(n.eventos.length)
  })
})

it('los hitos del TFG salen hacia atrás desde la entrega', () => {
  const h = hitosDesde('2027-05-14', '2027-01-13')
  expect(h.map((x) => x.nombre)).toEqual(['Índice', 'Bibliografía', 'Borrador', 'Entrega', 'Defensa'])
  const f = h.slice(0, 4).map((x) => x.fecha!)
  expect([...f].sort()).toEqual(f)
  expect(hitosDesde('2027-01-01', '2027-01-13')[0]!.fecha).toBe('2027-01-13')
})
