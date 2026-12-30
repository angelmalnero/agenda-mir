import { aInstante, hoyEn, sumarDias } from './tiempo'
import { ASIGNATURAS, type Sesion, type Tramo } from './valores'

/**
 * El contador de concentración. Nada cuenta segundos: todo sale de las horas guardadas,
 * así que da igual bloquear el móvil, recargar o quedarse sin red.
 */
const MIN = 60_000
const iso = (t: number) => new Date(t).toISOString()
const ms = (t: string) => Date.parse(t)

export interface Ritmo { foco: number | null; descanso: number | null }
export function leerRitmo(r: string): Ritmo {
  const [f, d] = r.split('-').map(Number)
  return r === 'libre' || !f || !d ? { foco: null, descanso: null } : { foco: f, descanso: d }
}
export const nombreRitmo = (r: string) => r === 'libre' ? 'Libre' : r.replace('-', ' y ')
/** En «Libre» no hay final, pero nadie estudia seis horas sin parar: es que se olvidó. */
const OLVIDO = 360
const topeDe = (t: Tramo) => (t.minutos ?? OLVIDO) * MIN
/** Descanso por defecto cuando el ritmo es libre. */
const DESCANSO_LIBRE = 10

export type Fase = 'foco' | 'pausa' | 'hecho' | 'descanso' | 'descansado' | 'acabada'
export interface EstadoSesion { fase: Fase; /** Milisegundos del bloque o descanso actual. */ llevado: number; objetivo: number | null; /** Cuándo toca avisar, si sigue corriendo. */ avisa: number | null }

const delBloque = (s: Sesion) => { const u = s.tramos.at(-1)!; return s.tramos.filter((t) => t.tipo === u.tipo && t.bloque === u.bloque) }
const suma = (l: readonly Tramo[], ahora: number) => l.reduce((a, t) => a + Math.max(0, (t.fin ? ms(t.fin) : ahora) - ms(t.inicio)), 0)

export function estadoDe(s: Sesion, ahora: number): EstadoSesion {
  const u = s.tramos.at(-1)!, objetivo = u.minutos === null ? null : u.minutos * MIN
  const tope = topeDe(u), bruto = suma(delBloque(s), ahora), llevado = Math.min(bruto, tope), completo = bruto >= tope
  const fase: Fase = s.acabada ? 'acabada' : u.tipo === 'descanso' ? (completo ? 'descansado' : 'descanso') : completo ? 'hecho' : u.fin ? 'pausa' : 'foco'
  return { fase, llevado, objetivo, avisa: fase === 'foco' || fase === 'descanso' ? ahora + tope - bruto : null }
}

/** Cierra lo que está abierto. Un bloque que ya había terminado acaba cuando terminó, no ahora. */
function cerrar(s: Sesion, ahora: number): Tramo[] {
  const u = s.tramos.at(-1)!
  if (u.fin) return s.tramos
  const sobra = Math.max(0, suma(delBloque(s), ahora) - topeDe(u))
  return [...s.tramos.slice(0, -1), { ...u, fin: iso(Math.max(ms(u.inicio), ahora - sobra)) }]
}
const con = (s: Sesion, tramos: Tramo[]): Sesion => ({ ...s, tramos })

export function empezar(v: Pick<Sesion, 'titulo' | 'categoria' | 'asignatura' | 'evento_id'>, ritmo: string, ahora: number): Sesion {
  return { id: crypto.randomUUID(), version: 0, ...v, empezada: iso(ahora), acabada: false, correccion: null, tramos: [{ tipo: 'foco', bloque: 0, inicio: iso(ahora), fin: null, minutos: leerRitmo(ritmo).foco }] }
}
export const pausar = (s: Sesion, ahora: number) => con(s, cerrar(s, ahora))
export function seguir(s: Sesion, ahora: number): Sesion {
  const u = s.tramos.at(-1)!
  return u.fin && u.tipo === 'foco' ? con(s, [...s.tramos, { ...u, inicio: iso(ahora), fin: null }]) : s
}
export function descansar(s: Sesion, ritmo: string, ahora: number): Sesion {
  const u = s.tramos.at(-1)!
  return con(s, [...cerrar(s, ahora), { tipo: 'descanso', bloque: u.bloque + 1, inicio: iso(ahora), fin: null, minutos: leerRitmo(ritmo).descanso ?? DESCANSO_LIBRE }])
}
export function otroBloque(s: Sesion, ritmo: string, ahora: number): Sesion {
  return con(s, [...cerrar(s, ahora), { tipo: 'foco', bloque: s.tramos.at(-1)!.bloque + 1, inicio: iso(ahora), fin: null, minutos: leerRitmo(ritmo).foco }])
}
/** Cambiar a mitad conserva lo estudiado, aunque ya pase del nuevo límite. */
export function cambiarRitmo(s: Sesion, ritmo: string, ahora: number): Sesion {
  const u = s.tramos.at(-1)!, { fase, llevado } = estadoDe(s, ahora)
  if (fase !== 'foco' && fase !== 'pausa') return s
  const { foco } = leerRitmo(ritmo)
  return con(s, [...s.tramos.slice(0, -1), { ...u, minutos: foco === null ? null : Math.min(1440, Math.max(foco, llevado / MIN)) }])
}
export const acabar = (s: Sesion, ahora: number): Sesion => ({ ...con(s, cerrar(s, ahora)), acabada: true })

// ------------------------------------------------------------------ horas de estudio
/** Los trozos que cuentan como estudio: sin pausas, sin descansos y sin pasarse del bloque. */
export function trozos(s: Sesion, ahora: number): { inicio: number; fin: number }[] {
  const salida: { inicio: number; fin: number }[] = []
  const queda = new Map<number, number>()
  // Si cambió de ritmo a mitad, manda el último.
  const limite = new Map<number, number>()
  for (const t of s.tramos) if (t.tipo === 'foco') limite.set(t.bloque, topeDe(t))
  for (const t of s.tramos) {
    if (t.tipo !== 'foco') continue
    const libre = queda.get(t.bloque) ?? limite.get(t.bloque)!
    const inicio = ms(t.inicio), fin = Math.min(Math.max(inicio, t.fin ? ms(t.fin) : ahora), inicio + libre)
    queda.set(t.bloque, libre - (fin - inicio))
    if (fin > inicio) salida.push({ inicio, fin })
  }
  return salida
}
/** Minutos estudiados cada día. Lo que cruza la medianoche se reparte entre los dos. */
export function porDia(s: Sesion, ahora: number): Map<string, number> {
  const m = new Map<string, number>()
  if (s.correccion !== null) return m.set(hoyEn(ms(s.empezada)), s.correccion)
  for (const t of trozos(s, ahora)) {
    let { inicio } = t
    while (inicio < t.fin) {
      const dia = hoyEn(inicio), corte = Math.min(t.fin, aInstante(sumarDias(dia, 1), 0))
      m.set(dia, (m.get(dia) ?? 0) + (corte - inicio) / MIN)
      inicio = corte
    }
  }
  return m
}
export const minutosDeSesion = (s: Sesion, ahora: number) => [...porDia(s, ahora).values()].reduce((a, b) => a + b, 0)

export function resumenEstudio(sesiones: readonly Sesion[], desde: string, hasta: string, ahora: number) {
  const dias = new Map<string, number>(), asignaturas = new Map<string, number>()
  let total = 0
  for (const s of sesiones) for (const [d, min] of porDia(s, ahora)) {
    if (d < desde || d > hasta) continue
    total += min
    dias.set(d, (dias.get(d) ?? 0) + min)
    const a = s.asignatura ?? 'Sin asignatura'
    asignaturas.set(a, (asignaturas.get(a) ?? 0) + min)
  }
  return { total, dias, asignaturas: [...asignaturas].sort((a, b) => b[1] - a[1]) }
}

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** La que puso la última vez con ese tema o, si no, la que nombra el título. */
export function asignaturaDe(titulo: string, sesiones: readonly Sesion[]): string | null {
  const t = llano(titulo)
  const antes = sesiones.filter((s) => s.asignatura && llano(s.titulo) === t).at(-1)?.asignatura
  return antes ?? ASIGNATURAS.find((a) => t.includes(llano(a))) ?? null
}

/** La que está en marcha, si hay alguna. */
export const sesionActiva = (sesiones: readonly Sesion[]) => sesiones.filter((s) => !s.acabada).sort((a, b) => (a.empezada < b.empezada ? -1 : 1)).at(-1)
