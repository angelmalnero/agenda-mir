import * as rrule from 'rrule'
import { aInstante, aMinutos, diaSemana, hoyEn, local, sumarDias, sumarReloj } from './tiempo'
import type { Ajustes, Categoria, Datos, Evento, Pausa } from './valores'

// En Node, rrule llega como CommonJS; en el navegador y en el Worker, como módulo.
const { RRule } = 'RRule' in rrule ? rrule : (rrule as unknown as { default: typeof rrule }).default
const MIN = 60_000
/** Un hueco más corto que esto no cuenta como tiempo libre. */
export const HUECO_MINIMO = 10

export interface Tramo { inicio: number; fin: number }
/** Una vez concreta de un evento. `rutina` son las comidas: ocupan sitio pero no se guardan como eventos. */
export interface Ocurrencia extends Tramo {
  clave: string
  fecha: string
  titulo: string
  evento: Evento | null
  categoria: Categoria
  esfuerzo: number
  movible: boolean
  viaje: number
}
export const minutosDe = (t: Tramo): number => Math.round((t.fin - t.inicio) / MIN)

// ------------------------------------------------------------------ repeticiones
const reglas = new WeakMap<Evento, rrule.RRule>()
const medianoche = (f: string) => new Date(`${f}T00:00:00Z`)
/** rrule trabaja solo con días, como si fueran UTC. La hora se pone después, en Madrid: así aguanta los cambios de hora. */
function reglaDe(e: Evento): rrule.RRule {
  let r = reglas.get(e)
  if (!r) reglas.set(e, (r = new RRule({ ...RRule.parseString(e.regla!), wkst: RRule.MO, dtstart: medianoche(local(Date.parse(e.inicio)).fecha) })))
  return r
}

/** Días en los que cae un evento, entre dos fechas incluidas. */
export function fechasDe(e: Evento, desde: string, hasta: string, pausas: readonly Pausa[] = []): string[] {
  const primera = local(Date.parse(e.inicio)).fecha
  if (!e.regla) return primera >= desde && primera <= hasta ? [primera] : []
  const fin = e.hasta && e.hasta < hasta ? e.hasta : hasta
  const inicio = primera > desde ? primera : desde
  if (inicio > fin) return []
  return reglaDe(e).between(medianoche(inicio), medianoche(fin), true).map((d) => d.toISOString().slice(0, 10))
    .filter((f) => !e.excepciones.includes(f) && !pausas.some((p) => p.categorias.includes(e.categoria) && f >= p.desde && f <= p.hasta))
}

export const horaDeInicio = (e: Evento): number => local(Date.parse(e.inicio)).min

const DESCONOCIDA: Categoria = { id: '', nombre: 'Otro', color: 'gris', icono: 'punto', esfuerzo: 2, movible: false, minutos: 60, orden: 99, oculta: true, version: 0 }
export function ocurrencia(e: Evento, fecha: string, categorias: readonly Categoria[]): Ocurrencia {
  const c = categorias.find((x) => x.id === e.categoria) ?? DESCONOCIDA
  const min = horaDeInicio(e)
  return {
    clave: `${e.id}|${fecha}`, fecha, titulo: e.titulo, evento: e, categoria: c, viaje: e.viaje,
    inicio: aInstante(fecha, min), fin: aInstante(fecha, min + e.minutos),
    esfuerzo: e.esfuerzo ?? c.esfuerzo, movible: e.movible ?? c.movible,
  }
}
const porInicio = (a: Tramo, b: Tramo) => a.inicio - b.inicio || b.fin - a.fin

/** Todo lo que toca algún día entre las dos fechas, aunque empezara la noche anterior. */
export function ocurrencias(d: Pick<Datos, 'eventos' | 'categorias' | 'pausas'>, desde: string, hasta: string): Ocurrencia[] {
  const a = aInstante(desde, 0), b = aInstante(hasta, 1440)
  return d.eventos
    .flatMap((e) => fechasDe(e, sumarDias(desde, -Math.ceil(e.minutos / 1440)), hasta, d.pausas).map((f) => ocurrencia(e, f, d.categorias)))
    .filter((o) => o.fin > a && o.inicio < b)
    .sort(porInicio)
}

// ------------------------------------------------------------------ tiempo libre
/** Quita de un tramo lo que ocupan otros. */
export function restar(t: Tramo, ocupados: readonly Tramo[]): Tramo[] {
  const libres: Tramo[] = []
  let desde = t.inicio
  for (const o of [...ocupados].sort(porInicio)) {
    if (o.fin <= desde) continue
    if (o.inicio >= t.fin) break
    if (o.inicio > desde) libres.push({ inicio: desde, fin: o.inicio })
    desde = Math.max(desde, o.fin)
  }
  if (desde < t.fin) libres.push({ inicio: desde, fin: t.fin })
  return libres
}

/** De levantarse a dormir. Si se acuesta pasada la medianoche, esas horas son todavía de este día. */
export function ventana(fecha: string, a: Pick<Ajustes, 'dormir' | 'despertar'>): Tramo {
  const de = aMinutos(a.despertar), hasta = aMinutos(a.dormir)
  return { inicio: aInstante(fecha, de), fin: aInstante(fecha, hasta <= de ? hasta + 1440 : hasta) }
}

const COMIDA: Categoria = { ...DESCONOCIDA, id: 'comida', nombre: 'Comida', esfuerzo: 1 }
/** Las comidas de ese día. Si otra cosa las pisa, queda solo lo que no pisa. */
export function comidasDe(fecha: string, a: Pick<Ajustes, 'comidas'>, eventos: readonly Tramo[]): Ocurrencia[] {
  return a.comidas.flatMap((c, i) => {
    const t = { inicio: aInstante(fecha, aMinutos(c.inicio)), fin: aInstante(fecha, aMinutos(c.inicio) + c.minutos) }
    return restar(t, eventos).filter((r) => minutosDe(r) >= HUECO_MINIMO).map((r, k) => ({
      ...r, clave: `comida${i}.${k}|${fecha}`, fecha, titulo: c.nombre, evento: null, categoria: COMIDA, esfuerzo: 1, movible: false, viaje: 0,
    }))
  })
}

export interface Dia { fecha: string; eventos: Ocurrencia[]; todo: Ocurrencia[]; huecos: Tramo[]; libre: number; mayor: Tramo | null }

/** El mismo cálculo para la pantalla, "Te cabe", "Hoy no llego" y el asistente. */
export function calcularDia(d: Omit<Datos, 'prioridades' | 'plantillas'>, fecha: string, ahora?: number): Dia {
  const v = ventana(fecha, d.ajustes)
  const cerca = ocurrencias(d, fecha, sumarDias(fecha, 1))
  const eventos = cerca.filter((o) => o.inicio < aInstante(fecha, 1440))
  const todo = [...eventos, ...comidasDe(fecha, d.ajustes, cerca)].sort(porInicio)
  const ocupados = [...cerca, ...todo].map((o) => ({
    inicio: o.inicio - o.viaje * MIN, fin: o.fin + (o.viaje + (o.evento ? d.ajustes.margen : 0)) * MIN,
  }))
  const desde = ahora === undefined ? v.inicio : Math.max(v.inicio, Math.ceil(ahora / MIN) * MIN)
  const huecos = desde < v.fin ? restar({ inicio: desde, fin: v.fin }, ocupados).filter((t) => minutosDe(t) >= HUECO_MINIMO) : []
  return {
    fecha, eventos, todo, huecos,
    libre: huecos.reduce((s, t) => s + minutosDe(t), 0),
    mayor: huecos.reduce<Tramo | null>((m, t) => (!m || minutosDe(t) > minutosDe(m) ? t : m), null),
  }
}

// ------------------------------------------------------------------ buscar sitio
export interface Busqueda {
  minutos: number
  esfuerzo: number
  viaje?: number
  desde: string
  dias: number
  ahora: number
  /** Las obligaciones no van a un día libre. */
  respetarLibres?: boolean
}
export interface Hueco extends Tramo { fecha: string; coste: number }

const CUARTO = 15 * MIN
/** Mejores sitios reales, uno por hueco, del más al menos cómodo. */
export function buscarHuecos(d: Omit<Datos, 'prioridades' | 'plantillas'>, b: Busqueda): Hueco[] {
  const salida: Hueco[] = []
  const viaje = (b.viaje ?? 0) * MIN
  for (let i = 0; i < b.dias; i++) {
    const fecha = sumarDias(b.desde, i)
    if (b.respetarLibres && d.ajustes.dias_libres.includes(diaSemana(fecha))) continue
    const dia = calcularDia(d, fecha, b.ahora)
    for (const h of dia.huecos) {
      const primero = h.inicio + viaje
      const redondo = Math.ceil(primero / CUARTO) * CUARTO
      const inicio = sumarReloj(redondo, b.minutos) + viaje <= h.fin ? redondo : primero
      const fin = sumarReloj(inicio, b.minutos)
      if (fin + viaje > h.fin) continue
      const min = local(inicio).min
      const pegado = b.esfuerzo >= 5 && dia.eventos.some((o) => o.esfuerzo >= 5 && (Math.abs(o.fin - inicio) < 20 * MIN || Math.abs(o.inicio - fin) < 20 * MIN))
      const coste = i * 10 + (pegado ? 25 : 0) + (dia.libre - b.minutos < 45 ? 15 : 0) + (min < 9 * 60 ? 10 : 0) + (min >= 21 * 60 ? 12 : 0)
      salida.push({ fecha, inicio, fin, coste })
    }
  }
  return salida.sort((x, y) => x.coste - y.coste || x.inicio - y.inicio)
}

export type Encaje =
  | { cabe: true; anterior: Ocurrencia | null }
  | { cabe: false; motivo: 'pisa' | 'viaje' | 'sueno'; con: Ocurrencia | null; alternativa: Hueco | null }

/** ¿Cabe algo a esa hora? Tiene en cuenta el desplazamiento de las dos cosas. */
export function encaja(d: Omit<Datos, 'prioridades' | 'plantillas'>, t: Tramo & { viaje: number; esfuerzo: number }, ahora: number, ignorar?: string): Encaje {
  const fecha = hoyEn(t.inicio)
  const cerca = ocurrencias(d, sumarDias(fecha, -1), sumarDias(fecha, 1)).filter((o) => o.evento?.id !== ignorar)
  const alternativa = () => buscarHuecos(
    { ...d, eventos: d.eventos.filter((e) => e.id !== ignorar) },
    { minutos: Math.round((t.fin - t.inicio) / MIN), esfuerzo: t.esfuerzo, viaje: t.viaje, desde: fecha, dias: 1, ahora },
  ).sort((a, b) => Math.abs(a.inicio - t.inicio) - Math.abs(b.inicio - t.inicio))[0] ?? null
  const pisa = cerca.find((o) => o.inicio < t.fin && o.fin > t.inicio)
  if (pisa) return { cabe: false, motivo: 'pisa', con: pisa, alternativa: alternativa() }
  const justo = cerca.find((o) => { const v = Math.max(o.viaje, t.viaje) * MIN; return o.inicio - v < t.fin && o.fin + v > t.inicio })
  if (justo) return { cabe: false, motivo: 'viaje', con: justo, alternativa: alternativa() }
  const v = [ventana(sumarDias(fecha, -1), d.ajustes), ventana(fecha, d.ajustes)]
  if (!v.some((x) => t.inicio >= x.inicio && t.fin <= x.fin)) return { cabe: false, motivo: 'sueno', con: null, alternativa: alternativa() }
  return { cabe: true, anterior: cerca.filter((o) => o.fin <= t.inicio && o.fecha === fecha).at(-1) ?? null }
}
