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
