import { ocurrencias, type Ocurrencia } from './agenda'
import { idDeVez, testNuevo } from './mir'
import { diaRelativo, diasEntre, diaSemana, hoyEn, lunesDe, mayuscula, nombreDia, nombreMes, numeroDia, sumarDias } from './tiempo'
import type { Ajustes, Datos, Habito, Medida, Pieza, Widget } from './valores'

export type Tamano = 'movil' | 'tablet' | 'pc'
/** Los de siempre en cada pantalla. */
export const ORIGINAL: Record<Tamano, readonly Pieza[]> = {
  movil: [{ w: 'despues', t: 'M' }, { w: 'importante', t: 'M' }],
  tablet: [{ w: 'importante', t: 'S' }, { w: 'netas', t: 'S' }, { w: 'semana', t: 'M' }],
  pc: [{ w: 'importante', t: 'S' }, { w: 'netas', t: 'S' }, { w: 'semana', t: 'S' }],
}
export const COLUMNAS: Record<Tamano, number> = { movil: 2, tablet: 2, pc: 3 }
export const ocupa = (t: Medida, p: Tamano) => Math.min(COLUMNAS[p], { S: 1, M: 2, L: 3 }[t])

/** Cada uno contesta a una sola pregunta. `t` es el tamaño con el que entra en el móvil. */
export const CATALOGO: readonly { w: Widget; nombre: string; que: string; t: Medida }[] = [
  { w: 'despues', nombre: 'Después', que: 'Qué me toca', t: 'M' },
  { w: 'importante', nombre: 'Lo importante', que: 'Las tres cosas de hoy', t: 'M' },
  { w: 'semana', nombre: 'Esta semana', que: 'Lo que tiene de especial', t: 'M' },
  { w: 'libre', nombre: 'Tiempo libre', que: 'Cuánto queda hoy', t: 'S' },
  { w: 'temporizador', nombre: 'Temporizador', que: 'Empezar a estudiar', t: 'S' },
  { w: 'test', nombre: 'Test de hoy', que: 'Cuántas preguntas van', t: 'S' },
  { w: 'repasos', nombre: 'Repasos', que: 'Qué toca repasar', t: 'S' },
  { w: 'vuelta', nombre: 'Vuelta actual', que: 'Cómo vas', t: 'S' },
  { w: 'netas', nombre: 'Netas', que: 'Cómo evolucionas', t: 'M' },
  { w: 'horas', nombre: 'Horas de estudio', que: 'Hoy y esta semana', t: 'S' },
  { w: 'examen', nombre: 'Examen MIR', que: 'Cuánto falta', t: 'S' },
  { w: 'tfg', nombre: 'TFG', que: 'Siguiente hito', t: 'S' },
  { w: 'gimnasio', nombre: 'Gimnasio', que: 'Cuándo voy esta semana', t: 'M' },
  { w: 'quedada', nombre: 'Próxima quedada', que: 'Con quién y cuándo', t: 'S' },
  { w: 'nota', nombre: 'Nota rápida', que: 'Lo que no quieres olvidar', t: 'M' },
  { w: 'compra', nombre: 'Lista de la compra', que: 'Lo que falta', t: 'M' },
  { w: 'recados', nombre: 'Recados', que: 'Lo que hay que hacer', t: 'M' },
  { w: 'habitos', nombre: 'Hábitos', que: 'Los de hoy', t: 'M' },
  { w: 'animo', nombre: 'Ánimo', que: 'Cómo estás hoy', t: 'M' },
]
const DE_MIR: ReadonlySet<Widget> = new Set(['test', 'repasos', 'vuelta', 'netas', 'examen'])
export const seVe = (w: Widget, a: Pick<Ajustes, 'ocultas'>) => !(DE_MIR.has(w) && a.ocultas.includes('mir')) && !(w === 'tfg' && a.ocultas.includes('practicas'))
export const fichaDe = (w: Widget) => CATALOGO.find((c) => c.w === w)!

const CLAVE = { movil: 'panel_movil', tablet: 'panel_tablet', pc: 'panel_pc' } as const
export const claveDe = (p: Tamano) => CLAVE[p]
export const panelDe = (a: Ajustes, p: Tamano): readonly Pieza[] => (a[CLAVE[p]] ?? ORIGINAL[p]).filter((x) => seVe(x.w, a))
export const ponerPieza = (l: readonly Pieza[], w: Widget, p: Tamano): Pieza[] => l.some((x) => x.w === w) ? [...l] : [...l, { w, t: p === 'movil' ? fichaDe(w).t : 'S' }]
export const quitarPieza = (l: readonly Pieza[], w: Widget) => l.filter((x) => x.w !== w)
export const medir = (l: readonly Pieza[], w: Widget, t: Medida) => l.map((x) => (x.w === w ? { ...x, t } : x))
/** Lleva una pieza al sitio que ocupa otra, o `n` puestos más allá. */
export function moverPieza(l: readonly Pieza[], w: Widget, a: Widget | number): Pieza[] {
  const de = l.findIndex((x) => x.w === w), hasta = typeof a === 'number' ? de + a : l.findIndex((x) => x.w === a)
  if (de < 0 || hasta < 0 || hasta >= l.length) return [...l]
  const n = [...l]
  n.splice(hasta, 0, n.splice(de, 1)[0]!)
  return n
}

// ------------------------------------------------------------------ lo que enseñan
/** Preguntas de test de hoy: las hechas y las previstas en la agenda. */
export function testDeHoy(d: Datos, hoy: string, ahora: number) {
  const hechos = d.tests.filter((t) => t.estado === 'hecho' && hoyEn(Date.parse(t.hecho_en)) === hoy)
  const quedan = ocurrencias(d, hoy, hoy).filter((o) => o.categoria.id === 'test' && !d.tests.some((t) => t.id === idDeVez(o.evento!.id, o.fecha) && t.estado !== 'pendiente'))
    .map((o) => ({ o, t: testNuevo(d, { titulo: o.titulo, evento: o.evento!.id, fecha: o.fecha, cuando: ahora }) }))
  const llevas = hechos.reduce((n, t) => n + t.total, 0)
  return { llevas, total: llevas + quedan.reduce((n, x) => n + x.t.total, 0), asignatura: quedan[0]?.t.asignatura ?? quedan[0]?.o.titulo ?? hechos.at(-1)?.asignatura ?? null, siguiente: quedan[0]?.o ?? null }
}
/** Lejos se cuenta en meses y cerca, en días. */
export function faltaPara(fecha: string, hoy: string): string {
  const n = diasEntre(hoy, fecha)
  return n < 0 ? 'Ya está hecho' : n === 0 ? 'Es hoy' : n === 1 ? '1 día' : n <= 90 ? `${n} días` : `${Math.round(n / 30.44)} meses`
}
/** «hoy», «el sábado» o «el 9 de enero», para algo que ya ha pasado. */
export function haceDe(fecha: string, hoy: string): string {
  const n = diasEntre(fecha, hoy)
  return n === 0 ? 'hoy' : n === 1 ? 'ayer' : n > 1 && n < 7 ? `el ${nombreDia(fecha)}` : `el ${numeroDia(fecha)} de ${nombreMes(fecha)}`
}
const CUALES = ['primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo']
export function gimnasioDe(d: Datos, hoy: string) {
  const lunes = lunesDe(hoy)
  const veces = ocurrencias(d, lunes, sumarDias(lunes, 6)).filter((o) => o.categoria.id === 'gimnasio').map((o) => ({ o, hecho: d.hechos.find((h) => h.evento_id === o.evento!.id && h.fecha === o.fecha) }))
  const i = veces.findIndex((v) => v.o.fecha === hoy && !v.hecho), luego = veces.find((v) => v.o.fecha > hoy), hechas = veces.filter((v) => v.hecho).length
  const frase = !veces.length ? '' : i >= 0 ? `Hoy va el ${CUALES[i] ?? 'siguiente'}` : luego ? `El siguiente, ${diaRelativo(luego.o.fecha, hoy).replace(/^(?!hoy|mañana)/, 'el ')}` : hechas === veces.length ? 'Semana completa' : 'Por esta semana, ya está'
  return { veces, frase }
}
export const habitosDe = (l: readonly Habito[], fecha: string) => l.filter((h) => h.dias.includes(diaSemana(fecha)))
/** Marca o desmarca un día. Se queda con los últimos, que son los que se enseñan. */
export const marcarHabito = (h: Habito, fecha: string): Habito => ({ ...h, hechas: h.hechas.includes(fecha) ? h.hechas.filter((x) => x !== fecha) : [...h.hechas, fecha].sort().slice(-400) })
/** Un mismo día tiene siempre el mismo id, así dos dispositivos no crean dos. */
export const idDeAnimo = (fecha: string) => `00000000-0000-4000-9000-0000${fecha.replaceAll('-', '')}`
export const ANIMOS = ['Muy mal', 'Mal', 'Regular', 'Bien', 'Muy bien'] as const

/** Lo que tiene de especial la semana: hitos y lo que no es de todos los días. */
export function semanaDe(d: Datos, hoy: string, ahora: number): { clave: string; texto: string; fecha: string; o: Ocurrencia | null }[] {
  const desde = sumarDias(hoy, 1), hasta = sumarDias(lunesDe(hoy), diaSemana(hoy) >= 6 ? 13 : 6), COMUN = new Set(['estudio', 'test', 'gimnasio', 'recados', 'descanso'])
  const hitos = d.hitos.filter((h) => !h.hecho && h.fecha && h.confirmada && h.fecha >= hoy && h.fecha <= hasta).map((h) => ({ clave: h.id, texto: `${mayuscula(h.nombre)} del TFG`, fecha: h.fecha!, o: null }))
  // Si ya hay un hito del TFG ese día, el rato reservado para él no aporta nada.
  const eventos = ocurrencias(d, desde, hasta).filter((o) => !o.evento!.regla && !COMUN.has(o.categoria.id) && o.inicio > ahora && !(o.categoria.id === 'tfg' && hitos.some((h) => h.fecha === o.fecha))).map((o) => ({ clave: o.clave, texto: o.titulo, fecha: hoyEn(o.inicio), o }))
  return [...hitos, ...eventos].sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.o?.inicio ?? 0) - (b.o?.inicio ?? 0))
}
