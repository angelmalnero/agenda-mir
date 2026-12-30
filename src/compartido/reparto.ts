import { buscarHuecos, calcularDia, minutosDe, type Hueco, type Ocurrencia } from './agenda'
import { aplicar, moverOcurrencia, nuevoEvento, poner, type Cambio } from './cambios'
import { hoyEn, sumarDias, sumarReloj } from './tiempo'
import type { Datos } from './valores'

const MIN = 60_000
const DIAS_VISTA = 7

export interface Movida {
  clave: string
  titulo: string
  /** Lo que se mueve entero, o la parte que falta de algo empezado o acortado. */
  parte: 'todo' | 'resto'
  de: number
  minutos: number
  /** null: no hay sitio en los próximos días y se queda como está. */
  a: Hueco | null
  opciones: Hueco[]
}
export interface Queda { clave: string; titulo: string; inicio: number; minutos: number; color: Ocurrencia['categoria']['color'] }
export interface Propuesta { quedan: Queda[]; mueven: Movida[]; recupera: number; cambios: Cambio[] }

/** Lo que puede irse a otro día: movible y sin terminar. */
export const movibles = (d: Datos, ahora: number): Ocurrencia[] =>
  calcularDia(d, hoyEn(ahora), ahora).eventos.filter((o) => o.movible && o.fin > ahora)

const redondear = (min: number) => Math.max(15, Math.ceil(min / 2 / 5) * 5)
/** "Test, 40 preguntas" se parte en dos con sus preguntas. */
function partirTitulo(t: string, parte: number): [string, string] {
  const m = /(\d+)(?=\s*(preguntas|$))/i.exec(t)
  if (!m) return [t, t]
  const n = Number(m[1]), a = Math.max(5, Math.round((n * parte) / 5) * 5), b = n - a
  if (b <= 0) return [t, t]
  const con = (x: number) => t.slice(0, m.index) + x + t.slice(m.index + m[0].length)
  return [con(a), con(b)]
}

/**
 * "Hoy no llego": deja un día mínimo (lo fijo y un test corto) y reparte lo demás en huecos reales.
 * `mover` son las claves elegidas a mano; `destinos`, los huecos elegidos a mano.
 */
export function aflojar(d: Datos, ahora: number, mover?: ReadonlySet<string>, destinos: ReadonlyMap<string, Hueco> = new Map()): Propuesta {
  const hoy = hoyEn(ahora)
  const dia = calcularDia(d, hoy, ahora)
  const pendientes = dia.eventos.filter((o) => o.fin > ahora)
  const puede = pendientes.filter((o) => o.movible)
  const test = puede.find((o) => o.categoria.id === 'test' && o.inicio >= ahora)
  const quedan: Queda[] = [], mueven: Movida[] = []
  const cambios: Cambio[] = []
  let datos = d
  let recupera = 0
  const hacer = (c: Cambio[]) => { cambios.push(...c); datos = aplicar(datos, c) }
  const queda = (o: Ocurrencia, titulo = o.titulo, inicio = o.inicio, minutos = minutosDe(o)) =>
    quedan.push({ clave: o.clave, titulo, inicio, minutos, color: o.categoria.color })

  // Lo que más importa busca sitio primero.
  const orden = [...puede].sort((a, b) => Number(b.categoria.id === 'test') - Number(a.categoria.id === 'test') || b.esfuerzo - a.esfuerzo || a.inicio - b.inicio)
  for (const o of pendientes.filter((x) => !x.movible)) queda(o)

  for (const o of orden) {
    if (mover ? !mover.has(o.clave) : false) { queda(o); continue }
    const total = o.evento!.minutos
    const hecho = o.inicio < ahora ? Math.floor((ahora - o.inicio) / MIN) : 0
    const corto = !mover && o === test && total >= 40 ? redondear(total) : 0
    if (!mover && o === test && !corto) { queda(o); continue }
    const quedaMin = corto || hecho
    const minutos = total - quedaMin
    if (minutos < 10) { queda(o); continue }

    const elegido = destinos.get(o.clave)
    const opciones = buscarHuecos(datos, { minutos, esfuerzo: o.esfuerzo, viaje: o.viaje, desde: sumarDias(hoy, 1), dias: DIAS_VISTA, ahora, respetarLibres: true })
    const a = (elegido && opciones.find((h) => h.inicio === elegido.inicio)) ?? opciones[0] ?? null
    const [t1, t2] = corto ? partirTitulo(o.titulo, corto / total) : [o.titulo, o.titulo]
    mueven.push({ clave: o.clave, titulo: t2, parte: quedaMin ? 'resto' : 'todo', de: sumarReloj(o.inicio, quedaMin), minutos, a, opciones: opciones.slice(0, 5) })
    if (!a) { queda(o); continue }
    recupera += minutos
    if (!quedaMin) { hacer(moverOcurrencia(datos.eventos, vigente(datos, o), a.inicio, minutos)); continue }
    // Se queda la parte hecha, o el test corto, y lo que falta va aparte.
    const v = vigente(datos, o)
    const corta = moverOcurrencia(datos.eventos, v, o.inicio, quedaMin).map((c) =>
      c.tabla === 'eventos' && c.tipo === 'poner' && !c.datos.regla ? poner('eventos', { ...c.datos, titulo: t1 }) : c)
    hacer([...corta, poner('eventos', nuevoEvento({
      titulo: t2, categoria: o.categoria.id, inicio: new Date(a.inicio).toISOString(), minutos,
      lugar: v.evento!.lugar, con: v.evento!.con, viaje: o.viaje, notas: v.evento!.notas, esfuerzo: v.evento!.esfuerzo, movible: true,
    }))])
    if (corto) queda(o, t1, o.inicio, quedaMin)
  }
  quedan.sort((a, b) => a.inicio - b.inicio)
  mueven.sort((a, b) => a.de - b.de)
  return { quedan, mueven, recupera, cambios }
}
/** La fila puede haber cambiado de versión al mover otra vez de la misma serie. */
const vigente = (d: Datos, o: Ocurrencia): Ocurrencia => ({ ...o, evento: d.eventos.find((e) => e.id === o.evento!.id) ?? o.evento })

/** Cosas de un día que se pisan. Si las hay, la app lo dice y propone qué mover. */
export function choques(eventos: readonly Ocurrencia[]): [Ocurrencia, Ocurrencia][] {
  return eventos.flatMap((a, i) => eventos.slice(i + 1).filter((b) => b.inicio < a.fin && b.fin > a.inicio).map((b) => [a, b] as [Ocurrencia, Ocurrencia]))
}
