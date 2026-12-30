import { reglaSemanal } from './cambios'
import { diaSemana, diasEntre, hoyEn, local, mayuscula, sumarDias } from './tiempo'
import type { Categoria } from './valores'

export interface Entendido {
  titulo: string
  categoria: string
  fecha: string
  /** Minutos desde medianoche. null si no ha dicho hora. */
  hora: number | null
  minutos: number
  con: string | null
  lugar: string | null
  regla: string | null
}

const PLANAS: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' }
/** Minúsculas y sin tildes, letra por letra, para que las posiciones no cambien. La ñ se respeta. */
const plana = (t: string) => t.toLowerCase().replace(/[áéíóúü]/g, (c) => PLANAS[c]!)

const DIA = '(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)'
const nDia = (t: string) => ['lu', 'ma', 'mi', 'ju', 'vi', 'sa', 'do'].indexOf(t.slice(0, 2)) + 1
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const NUMEROS: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 }
const num = (t: string) => NUMEROS[t] ?? Number(t.replace(',', '.'))

const PISTAS: [string, RegExp][] = [
  ['simulacro', /\b(mini)?simulacros?\b/],
  ['tfg', /\btfg\b/],
  ['test', /\btests?\b|\bpreguntas\b/],
  ['gimnasio', /\b(gym|gimnasio|pierna|entrenar|entreno|correr|nadar|natacion|yoga|pilates|spinning|padel|deporte|piscina)\b/],
  ['practicas', /\b(practicas|rotatorio|hospital|guardia)\b/],
  ['clase', /\b(clase|academia)\b/],
  ['estudio', /\b(estudiar|estudio|repasar|repaso|tema|temas|corregir|correccion)\b/],
  ['quedada', /\b(cafe|cena|cenar|cine|cumple|cumpleaños|quedar|quedada|cañas|copas|fiesta|concierto|merienda|paseo|boda|teatro)\b|\b(comer|comida|desayuno|desayunar) con\b/],
  ['recados', /\b(comprar|compra|farmacia|recados?|banco|dentista|medico|peluqueria|correos|supermercado)\b/],
  ['descanso', /\b(descanso|descansar|siesta|leer|peli|serie)\b/],
]
const LARGOS: [RegExp, number][] = [[/\b(cena|cenar)\b/, 90], [/\b(cine|concierto|fiesta|cumple|cumpleaños|teatro)\b/, 150]]

/** Entiende "café con Marta el jueves 19:45" sin conexión y sin IA. */
export function interpretar(texto: string, ahora: number, categorias: readonly Categoria[]): Entendido {
  const hoy = hoyEn(ahora)
  let t = texto.replace(/\s+/g, ' ').trim()
  let p = plana(t)
  /** Busca, quita el trozo encontrado y devuelve la coincidencia. */
  const tomar = (r: RegExp): RegExpExecArray | null => {
    const m = r.exec(p)
    if (m) { t = `${t.slice(0, m.index)} | ${t.slice(m.index + m[0].length)}`; p = plana(t) }
    return m
  }

  // Repeticiones
  let regla: string | null = null
  let fecha: string | null = null
  let dias: number[] = []
  let m = tomar(new RegExp(`\\b(?:todas las semanas |cada semana )?de (${DIA}) a (${DIA})\\b`))
  if (m) { const a = nDia(m[1]!), b = nDia(m[2]!); for (let i = a; i !== b % 7 + 1 || !dias.length; i = i % 7 + 1) dias.push(i) }
  else if (tomar(/\bentre semana\b/)) dias = [1, 2, 3, 4, 5]
  else if ((m = tomar(new RegExp(`\\b(?:todos los|cada|los) (${DIA}(?:(?:, ?| y (?:los )?)${DIA})*)(?![\\wñ])`)))) dias = [...m[1]!.matchAll(new RegExp(DIA, 'g'))].map((x) => nDia(x[0]))
  else if (tomar(/\b(?:todos los dias|cada dia|a diario)\b/)) regla = 'FREQ=DAILY'
  if (dias.length) regla = reglaSemanal(dias)

  // Momento del día, que ayuda a entender "a las 9"
  let momento: 'manana' | 'tarde' | 'noche' | null = null
  if ((m = tomar(/\b(?:(esta)|(?:de|por|a) la) (mañana|tarde|noche)\b/)) || (m = tomar(/\b(mañana) por la (mañana|tarde|noche)\b/))) {
    momento = m[2] === 'mañana' ? 'manana' : (m[2] as 'tarde' | 'noche')
    if (m[1] === 'esta') fecha = hoy
    if (m[1] === 'mañana') fecha = sumarDias(hoy, 1)
  } else if (tomar(/\bal? mediodia\b/)) momento = 'tarde'

  // Horas y duración
  let hora: number | null = null, minutos: number | null = null
  let aMano = false
  const H = '(\\d{1,2})(?:[:.](\\d{2}))?(?: ?h(?:oras)?\\b)?'
  const poner = (h: string, mm: string | undefined, extra = 0): number | null => {
    let n = Number(h)
    if (n > 24 || Number(mm ?? 0) > 59) return null
    const dosCifras = h.length === 2
    if (n < 12 && (momento === 'tarde' || (momento === 'noche' && n >= 6))) n += 12
    else if (!momento && !dosCifras && (n >= 1 && n <= 6 || (n === 7 && mm === undefined))) n += 12
    else if (!momento && !dosCifras && n >= 8 && n <= 11 && /\b(cena|cenar|cine|copas|fiesta|concierto)\b/.test(p)) n += 12
    return (n % 24) * 60 + Number(mm ?? 0) + extra
  }
  if ((m = tomar(new RegExp(`\\b(?:de |desde )?(?:las? )?${H} ?(?:a|-|hasta) ?(?:las? )?${H}(?![\\d/])`)))) {
    aMano = true
    hora = poner(m[1]!, m[2])
    const fin = poner(m[3]!, m[4])
    if (hora !== null && fin !== null) minutos = (fin - hora + 1440) % 1440 || null
  }
  const DURA: [RegExp, (x: RegExpExecArray) => number][] = [
    [/\b(?:durante )?(?:una )?hora y media\b/, () => 90],
    [/\b(?:durante )?media hora\b/, () => 30],
    [/\b(?:durante )?(un|una|dos|tres|cuatro|cinco|seis|\d{1,2}(?:[.,]5)?) horas?(?: y (media|\d{1,2})(?: ?min(?:utos)?)?)?(?![\wñ])/, (x) => num(x[1]!) * 60 + (x[2] === 'media' ? 30 : Number(x[2] ?? 0))],
    [/\b(?:durante )?([1-7])(?:[.,](5))? ?h(?: ?(\d{2})(?: ?m(?:in)?)?)?\b/, (x) => Number(x[1]) * 60 + (x[2] ? 30 : 0) + Number(x[3] ?? 0)],
    [/\b(?:durante )?(\d{1,3}) ?(?:min|minutos|m|')(?![\wñ])/, (x) => Number(x[1])],
  ]
  if (minutos === null) for (const [r, f] of DURA) if ((m = tomar(r))) { minutos = f(m); break }
  if (!aMano) {
    if ((m = tomar(/\ba las? (\d{1,2})(?::(\d{2})| y (media|cuarto|\d{1,2})| menos (cuarto|\d{1,2}))?(?: ?h\b)?/))) {
      const suma = m[3] ? (m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : Number(m[3])) : m[4] ? -(m[4] === 'cuarto' ? 15 : Number(m[4])) : 0
      hora = poner(m[1]!, m[2], suma)
    } else if ((m = tomar(/\b(?:a |sobre )?(?:las? )?(\d{1,2})[:.](\d{2})(?: ?h\b)?(?!\/)/)) || (m = tomar(/\b(\d{1,2}) ?h\b/))) hora = poner(m[1]!, m[2])
  }

  // Fecha
  if (!fecha) {
    if (tomar(/\bpasado mañana\b/)) fecha = sumarDias(hoy, 2)
    else if (tomar(/(?<![\wñ])mañana(?![\wñ])/)) fecha = sumarDias(hoy, 1)
    else if (tomar(/\bhoy\b/)) fecha = hoy
    else if ((m = tomar(/\b(?:dentro de|en) (\d{1,2}|un|dos|tres|cuatro|cinco|seis) dias?\b/))) fecha = sumarDias(hoy, num(m[1]!))
    else if ((m = tomar(new RegExp(`\\b(?:el )?(?:${DIA},? )?(?:dia )?(\\d{1,2}) de (${MESES.join('|')})(?: (?:de|del) (\\d{4}))?\\b`)))) fecha = fechaCon(Number(m[1]), MESES.indexOf(m[2]!) + 1, m[3], hoy)
    else if ((m = tomar(/\b(?:el )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) fecha = fechaCon(Number(m[1]), Number(m[2]), m[3], hoy)
    else if ((m = tomar(new RegExp(`\\b(?:el |este |proximo |el proximo )?(${DIA})(?: (que viene|proximo))?(?![\\wñ])`)))) {
      const salto = (nDia(m[1]!) - diaSemana(hoy) + 7) % 7
      const pasada = hora === null || hora <= local(ahora).min
      fecha = sumarDias(hoy, salto || (m[2] || pasada ? 7 : 0))
    } else if ((m = tomar(/\bel dia (\d{1,2})\b/))) {
      const d = Number(m[1]), [a, me] = [Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7))]
      fecha = d >= Number(hoy.slice(8)) ? fechaCon(d, me, String(a), hoy) : fechaCon(d, me % 12 + 1, String(me === 12 ? a + 1 : a), hoy)
    }
  }
  if (!fecha) {
    fecha = hoy
    if (dias.length) while (!dias.includes(diaSemana(fecha))) fecha = sumarDias(fecha, 1)
    if (hora !== null && fecha === hoy && hora < local(ahora).min) fecha = regla && dias.length ? siguiente(fecha, dias) : sumarDias(hoy, 1)
  }

  // Lo que queda es el título, con su compañía y su sitio
  let resto = t.replace(/\s*\|\s*/g, ' | ').replace(/(?:\s*\|\s*)+/g, ' | ')
  let lugar: string | null = null
  const l = /(?:^|\s)en ((?!\d)[^|,]+?)\s*(?=\||,|$)/i.exec(resto)
  if (l && l.index > 0) { lugar = limpiar(l[1]!); resto = resto.slice(0, l.index) + ' | ' + resto.slice(l.index + l[0].length) }
  const c = /(?:^|\s)con ([^|,]+?)\s*(?=\||,|$)/i.exec(resto)
  const con = c ? limpiar(c[1]!) || null : null
  const titulo = mayuscula(limpiar(resto.replace(/\|/g, ' ')))

  const visibles = categorias.filter((x) => !x.oculta)
  const quien = plana(texto)
  const suya = visibles.find((x) => plana(x.nombre).length > 2 && new RegExp(`(?<![\\wñ])${plana(x.nombre).replace(/[^\wñ ]/g, '.')}(?![\\wñ])`).test(quien))
  const pista = PISTAS.find(([id, r]) => r.test(quien) && visibles.some((x) => x.id === id))?.[0]
  const categoria = visibles.find((x) => x.id === (suya?.id ?? pista ?? (con ? 'quedada' : 'otro'))) ?? visibles.at(-1) ?? categorias[0]!
  const largo = categoria.id === 'quedada' ? LARGOS.find(([r]) => r.test(quien))?.[1] : undefined
  return { titulo, categoria: categoria.id, fecha, hora, minutos: Math.min(1440, Math.max(5, Math.round(minutos ?? largo ?? categoria.minutos))), con, lugar, regla }
}

function siguiente(fecha: string, dias: number[]): string {
  do fecha = sumarDias(fecha, 1); while (!dias.includes(diaSemana(fecha)))
  return fecha
}
function fechaCon(d: number, m: number, a: string | undefined, hoy: string): string | null {
  const con = (y: number) => {
    const f = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const v = Date.parse(`${f}T00:00:00Z`)
    return !Number.isNaN(v) && new Date(v).toISOString().startsWith(f) ? f : null
  }
  if (a) return con(a.length === 2 ? 2000 + Number(a) : Number(a))
  const f = con(Number(hoy.slice(0, 4)))
  return f && diasEntre(f, hoy) > 0 ? con(Number(hoy.slice(0, 4)) + 1) : f
}
const limpiar = (t: string) => {
  let x = t.replace(/\s+/g, ' ').trim(), y
  do { y = x; x = x.replace(/^(?:el|a|de|,|-|;|\.|para|y)\s+|\s+(?:el|la|a|de|,|-|;|para|en|y|con|los|las)$|[,;.-]+$/gi, '').trim() } while (x !== y)
  return x
}
