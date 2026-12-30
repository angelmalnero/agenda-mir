export const ZONA = 'Europe/Madrid'

const partes = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
const fecha = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, weekday: 'long', day: 'numeric', month: 'long' })
const mes = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, month: 'numeric' })

/** Minutos desde medianoche en Madrid. */
export function minutosDelDia(d: Date): number {
  const v = Object.fromEntries(partes.formatToParts(d).map((p) => [p.type, p.value]))
  return Number(v.hour) * 60 + Number(v.minute)
}
export const aMinutos = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
export const aHora = (min: number): string => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`

/** "Miércoles 13 de enero" */
export function fechaLarga(d: Date): string {
  const t = fecha.format(d).replace(',', '')
  return t[0]!.toUpperCase() + t.slice(1)
}
export const esInvierno = (d: Date): boolean => [12, 1, 2].includes(Number(mes.format(d)))

/** Un intervalo horario puede cruzar la medianoche: de 21:30 a 07:30. */
export function dentroDe(min: number, desde: string, hasta: string): boolean {
  const a = aMinutos(desde), b = aMinutos(hasta)
  return a <= b ? min >= a && min < b : min >= a || min < b
}

// ------------------------------------------------------------------ días e instantes
// Un día es 'AAAA-MM-DD' en Madrid. Un instante son milisegundos. Los minutos se cuentan desde la medianoche local.

const DIA_MS = 86_400_000
const enUtc = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`)
const aFecha = (utc: number): string => new Date(utc).toISOString().slice(0, 10)

export const sumarDias = (fecha: string, n: number): string => aFecha(enUtc(fecha) + n * DIA_MS)
export const diasEntre = (a: string, b: string): number => Math.round((enUtc(b) - enUtc(a)) / DIA_MS)
/** 1 es lunes y 7, domingo. */
export const diaSemana = (fecha: string): number => new Date(enUtc(fecha)).getUTCDay() || 7
export const lunesDe = (fecha: string): string => sumarDias(fecha, 1 - diaSemana(fecha))
export const primeroDeMes = (fecha: string): string => `${fecha.slice(0, 7)}-01`
export function sumarMeses(fecha: string, n: number): string {
  const d = new Date(enUtc(primeroDeMes(fecha)))
  d.setUTCMonth(d.getUTCMonth() + n)
  return aFecha(d.getTime())
}

const completo = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
})
function comoUtc(ms: number): number {
  const p: Record<string, string> = {}
  for (const x of completo.formatToParts(ms)) p[x.type] = x.value
  return Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!)
}
/** Diferencia con UTC, en ms, en un instante. */
const desfase = (ms: number): number => comoUtc(ms) - Math.floor(ms / 1000) * 1000

const porDia = new Map<string, [number, number]>()
function desfasesDe(fecha: string): [number, number] {
  let d = porDia.get(fecha)
  if (!d) porDia.set(fecha, (d = [desfase(enUtc(fecha) - DIA_MS / 2), desfase(enUtc(fecha) + 1.5 * DIA_MS)]))
  return d
}

/**
 * Hora local de Madrid a instante. Los minutos pueden pasar de 1440: son del día siguiente.
 * Una hora que no existe (cambio de marzo) se adelanta; una que se repite (octubre) es la primera.
 */
export function aInstante(fecha: string, minutos: number): number {
  const pared = enUtc(fecha) + minutos * 60_000
  const [antes, despues] = desfasesDe(aFecha(pared))
  if (antes === despues || desfase(pared - antes) === antes) return pared - antes
  return desfase(pared - despues) === despues ? pared - despues : pared - antes
}
export function local(ms: number): { fecha: string; min: number } {
  const u = comoUtc(ms)
  return { fecha: aFecha(u), min: Math.floor((u % DIA_MS) / 60_000) }
}
export const hoyEn = (d: Date | number): string => local(Number(d)).fecha
/** Suma minutos de reloj: de 0:00 a 8:00 son 480 aunque esa noche cambie la hora. */
export function sumarReloj(ms: number, minutos: number): number {
  const l = local(ms)
  return aInstante(l.fecha, l.min + minutos)
}

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] as const
export const nombreDia = (fecha: string): string => DIAS[diaSemana(fecha) - 1]!
export const nombreMes = (fecha: string): string => MESES[+fecha.slice(5, 7) - 1]!
export const mayuscula = (t: string): string => t && t[0]!.toUpperCase() + t.slice(1)
export const numeroDia = (fecha: string): number => +fecha.slice(8)
export const horaDe = (ms: number): string => aHora(local(ms).min)

/** "hoy", "mañana", "viernes" o "viernes 22 de enero" */
export function diaRelativo(fecha: string, hoy: string): string {
  const n = diasEntre(hoy, fecha)
  if (n === 0) return 'hoy'
  if (n === 1) return 'mañana'
  if (n > 1 && n < 7) return nombreDia(fecha)
  return `${nombreDia(fecha)} ${numeroDia(fecha)} de ${nombreMes(fecha)}`
}
/** "1 h 45 min", "45 min", "2 h" */
/** Para las listas: «1 h 45». */
export const duracionCorta = (min: number) => (min > 60 ? duracion(min).replace(/ min$/, '') : duracion(min))
export function duracion(min: number): string {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ')
}
