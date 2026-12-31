import { buscarHuecos } from './agenda'
import { aplicar, nuevoEvento, poner, type Cambio } from './cambios'
import { esMini, nombresAsignaturas } from './mir'
import { aInstante, aMinutos, diasEntre, hoyEn } from './tiempo'
import type { Asignatura, Datos } from './valores'

/** Una línea del plan de la academia. Es solo texto: nunca se interpreta como instrucciones. */
export interface LineaPlan { asignatura: string | null; tema: string; fecha: string | null; hora: string | null; minutos: number | null }
export const MAX_LINEAS = 1000

const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const RE_FECHA = /\b(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?|(\d{1,2}) (?:de )?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\.?(?: (?:de(?:l)? )?(\d{4}))?)(?![\d/])/i
const RE_HORA = /\b([01]?\d|2[0-3])[:.]([0-5]\d)(?: ?h)?\b/

function fechaDe(m: RegExpExecArray, hoy: string): string | null {
  const [, a1, m1, d1, d2, m2, a2, d3, m3, a3] = m
  const mes = m1 ?? m2 ?? String(MESES.indexOf(m3!.toLowerCase().replace('set', 'sep')) + 1), dia = d1 ?? d2 ?? d3!
  const de = (a: number) => {
    const f = `${a}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`, x = new Date(`${f}T12:00:00Z`)
    return !Number.isNaN(x.getTime()) && x.toISOString().slice(0, 10) === f ? f : null
  }
  const a = a1 ?? a2 ?? a3
  if (a) return de(a.length === 2 ? 2000 + Number(a) : Number(a))
  // Sin año: el que la deje más cerca, contando con que un plan mira hacia delante.
  const este = Number(hoy.slice(0, 4)), f = de(este)
  return f && diasEntre(f, hoy) > 90 ? de(este + 1) : f
}

/** Saca la fecha y la hora de un texto y devuelve lo que queda. */
function sacar(texto: string, hoy: string): { resto: string; fecha: string | null; hora: string | null } {
  let resto = texto, fecha: string | null = null, hora: string | null = null
  const f = RE_FECHA.exec(resto)
  if (f && (fecha = fechaDe(f, hoy))) resto = resto.replace(f[0], ' ').replace(/^\W*(lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)\b/i, ' ')
  const h = RE_HORA.exec(resto)
  if (h && fecha) { hora = `${h[1]!.padStart(2, '0')}:${h[2]}`; resto = resto.replace(h[0], ' ') }
  return { resto: resto.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:,;.()–-]+|[\s:,;(–-]+$/g, ''), fecha, hora }
}

function celdas(linea: string, sep: string): string[] {
  const l: string[] = []
  let v = '', dentro = false
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i]!
    if (c === '"') { if (dentro && linea[i + 1] === '"') { v += '"'; i++ } else dentro = !dentro }
    else if (c === sep && !dentro) { l.push(v.trim()); v = '' } else v += c
  }
  return [...l, v.trim()]
}
const COLUMNAS: [keyof LineaPlan, RegExp][] = [['asignatura', /^(asignatura|materia|bloque)/], ['tema', /^(tema|contenido|titulo|actividad|que)/], ['fecha', /^(fecha|dia)/], ['hora', /^hora/], ['minutos', /^(minutos|min|duracion)/]]

/** Entiende un CSV, una tabla copiada o una lista con títulos. Lo que no entiende lo cuenta, no lo inventa. */
export function leerPlan(texto: string, l: readonly Asignatura[], hoy: string): { lineas: LineaPlan[]; sueltas: number } {
  const nombres = nombresAsignaturas(l)
  const conocida = (t: string) => nombres.find((n) => llano(n) === llano(t)) ?? null
  const filas = texto.split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, MAX_LINEAS)
  const cabecera = (sep: string) => celdas(filas[0] ?? '', sep).map((c) => COLUMNAS.find(([, re]) => re.test(llano(c)))?.[0])
  const sep = ['\t', ';', ','].find((s) => cabecera(s).filter(Boolean).length >= 2) ?? ['\t', ';'].find((s) => filas.filter((f) => f.includes(s)).length > filas.length / 2)
  const lineas: LineaPlan[] = []
  let sueltas = 0
  const meter = (v: LineaPlan) => {
    const tema = v.tema.slice(0, 200).trim(), asignatura = v.asignatura?.slice(0, 60).trim() || null
    if (!tema || (!asignatura && !v.fecha)) { sueltas++; return }
    if (!lineas.some((x) => x.tema === tema && x.asignatura === asignatura && x.fecha === v.fecha)) lineas.push({ ...v, tema, asignatura })
  }
  if (sep) {
    const cab = cabecera(sep), con = cab.filter(Boolean).length >= 2
    for (const f of con ? filas.slice(1) : filas) {
      const c = celdas(f, sep), v: LineaPlan = { asignatura: null, tema: '', fecha: null, hora: null, minutos: null }
      const quedan: string[] = []
      c.forEach((t, i) => {
        const k = con ? cab[i] : undefined
        if (!t || (con && !k)) return
        if (k === 'asignatura') v.asignatura = conocida(t) ?? t
        else if (k === 'tema') v.tema = t
        else if (k === 'minutos') { const n = parseInt(t); if (n >= 5 && n <= 720) v.minutos = n }
        else if (k === 'hora') { const h = RE_HORA.exec(t); if (h) v.hora = `${h[1]!.padStart(2, '0')}:${h[2]}` }
        else if (k === 'fecha') { const s = sacar(t, hoy); v.fecha = s.fecha; v.hora ??= s.hora }
        else {
          const s = sacar(t, hoy)
          if (s.fecha && !s.resto) { v.fecha = s.fecha; v.hora ??= s.hora } else if (RE_HORA.test(t) && t.length < 8) v.hora = t.padStart(5, '0').slice(0, 5).replace('.', ':')
          else if (!v.asignatura && conocida(t)) v.asignatura = conocida(t); else quedan.push(t)
        }
      })
      if (!con) { if (!v.asignatura && quedan.length > 1) v.asignatura = quedan.shift()!; v.tema = quedan.join(', ') }
      meter({ ...v, tema: v.tema || v.asignatura || '' })
    }
    return { lineas, sueltas }
  }
  let titulo: string | null = null
  for (const f of filas) {
    const vineta = /^(?:[-*•·▪◦]|\d{1,3}[.)])\s+/.test(f), limpio = f.replace(/^(?:[-*•·▪◦]|#+|\d{1,3}[.)])\s*/, '')
    const { resto, fecha, hora } = sacar(limpio, hoy), sinDos = limpio.replace(/:\s*$/, '')
    if (!fecha && (conocida(sinDos) || (!vineta && /:$/.test(f)) || f.startsWith('#'))) { titulo = conocida(sinDos) ?? sinDos; continue }
    // «Cardiología: arritmias»
    const m = /^([^:]{3,60}):\s*(.+)$/.exec(resto), de = m && conocida(m[1]!)
    meter({ asignatura: de || conocida(resto) || (/simulacro/i.test(resto) ? null : titulo), tema: de ? m[2]! : resto, fecha, hora, minutos: null })
  }
  return { lineas, sueltas }
}

export interface ResumenPlan { asignaturas: number; temas: number; enAgenda: number; sinHueco: LineaPlan[]; cambios: Cambio[] }
/** Junta el plan con lo que ya tiene. No borra nada y, si se repite, no duplica. */
export function aplicarPlan(d: Datos, lineas: readonly LineaPlan[], conFechas: boolean, ahora: number): ResumenPlan {
  const hoy = hoyEn(ahora), tocadas = new Map<string, Asignatura>(), sinHueco: LineaPlan[] = [], eventos: Cambio[] = []
  let temas = 0, nuevas = 0, orden = Math.max(-1, ...d.asignaturas.map((a) => a.orden)), datos = d
  for (const x of lineas) {
    if (!x.asignatura) continue
    const clave = llano(x.asignatura)
    let a = tocadas.get(clave) ?? d.asignaturas.find((y) => llano(y.nombre) === clave)
    if (!a) { nuevas++; a = { id: crypto.randomUUID(), version: 0, nombre: x.asignatura, peso: null, dificultad: null, temas: [], orden: ++orden, repaso: null, repasos: 0 } }
    // «Asignatura entera» solo estaba para poder marcar algo: los temas de verdad ocupan su sitio.
    const suyos = a.temas.length === 1 && a.temas[0]!.nombre === 'Asignatura entera' && !Object.keys(a.temas[0]!.vistas).length ? [] : a.temas
    const falta = llano(x.tema) !== clave && !suyos.some((t) => llano(t.nombre) === llano(x.tema)) && suyos.length < 200
    if (falta) temas++
    tocadas.set(clave, falta ? { ...a, temas: [...suyos, { nombre: x.tema, vistas: {} }] } : a.version || a.temas.length ? a : { ...a, temas: [{ nombre: 'Asignatura entera', vistas: {} }] })
  }
  if (conFechas) for (const x of lineas) {
    if (!x.fecha || x.fecha < hoy) continue
    const simulacro = /simulacro/i.test(x.tema), titulo = x.tema
    if (datos.eventos.some((e) => e.titulo === titulo && !e.regla && hoyEn(Date.parse(e.inicio)) === x.fecha)) continue
    const minutos = x.minutos ?? (simulacro ? (esMini(x.tema) ? 150 : d.ajustes.examen_minutos) : 90)
    const inicio = x.hora ? aInstante(x.fecha, aMinutos(x.hora)) : buscarHuecos(datos, { minutos, esfuerzo: 3, desde: x.fecha, dias: 1, ahora })[0]?.inicio
    if (inicio === undefined) { sinHueco.push(x); continue }
    const c = poner('eventos', nuevoEvento({ titulo, categoria: simulacro ? 'simulacro' : 'estudio', minutos, inicio: new Date(inicio).toISOString() }))
    eventos.push(c)
    datos = aplicar(datos, [c])
  }
  const cambiadas = [...tocadas.values()].filter((a) => a !== d.asignaturas.find((y) => y.id === a.id))
  return { asignaturas: nuevas, temas, enAgenda: eventos.length, sinHueco, cambios: [...cambiadas.map((a) => poner('asignaturas', a)), ...eventos] }
}
