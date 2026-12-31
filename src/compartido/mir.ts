import { buscarHuecos, ocurrencias, type Hueco, type Ocurrencia } from './agenda'
import { aplicar, nuevoEvento, poner, type Cambio } from './cambios'
import { diasEntre, hoyEn, sumarDias, sumarReloj } from './tiempo'
import { ASIGNATURAS, type Asignatura, type Datos, type ErrorMir, type Evento, type Hito, type Motivo, type Sesion, type Simulacro, type Test, type Vuelta } from './valores'

// ------------------------------------------------------------------ netas
/** Un fallo resta la parte que diga la convocatoria: en las recientes, tres fallos quitan un acierto. */
export const netas = (aciertos: number, fallos: number, restan = 3) => aciertos - fallos / restan
/** «26,3» o «52» */
export const conComa = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
export const porciento = (aciertos: number, total: number) => Math.round((100 * aciertos) / total)

/** Escribir una cifra en el teclado. Devuelve lo mismo si se pasaría del máximo. */
export function teclear(valor: number | null, cifra: number, maximo: number): number | null {
  const n = (valor ?? 0) * 10 + cifra
  return n > maximo ? valor : n
}
/** Ya no cabe otra cifra: se puede pasar solo a los fallos. */
export const completa = (valor: number | null, maximo: number) => valor !== null && (valor * 10 > maximo || String(valor).length >= String(maximo).length)

// ------------------------------------------------------------------ tests y simulacros que faltan por apuntar
/** El mismo identificador en todos los dispositivos para una vez concreta: así no se apunta dos veces. */
export function idDeVez(evento: string, fecha: string): string {
  const cola = (BigInt(`0x${evento.slice(24)}`) ^ BigInt(fecha.replaceAll('-', ''))).toString(16).padStart(12, '0')
  return evento.slice(0, 24) + cola
}
/** «Test, 40 preguntas» */
export function preguntasDe(titulo: string): number | null {
  const n = Number((/(\d{1,3})\s*preg/i.exec(titulo) ?? /^test\D*(\d{2,3})$/i.exec(titulo.trim()))?.[1])
  return n >= 1 && n <= 500 ? n : null
}
export const esMini = (titulo: string) => /mini/i.test(titulo)

export function testNuevo(d: Datos, v: { titulo: string; evento?: string; fecha?: string; sesion?: Sesion; cuando: number }): Test {
  const hechos = d.tests.filter((t) => t.estado === 'hecho')
  const id = v.evento && v.fecha ? idDeVez(v.evento, v.fecha) : v.sesion?.id ?? crypto.randomUUID()
  return d.tests.find((t) => t.id === id) ?? {
    id, version: 0, evento_id: v.evento ?? null, sesion_id: v.sesion?.id ?? null, asignatura: v.sesion?.asignatura ?? asignaturaEn(v.titulo, d.asignaturas),
    hecho_en: new Date(v.cuando).toISOString(), total: preguntasDe(v.titulo) ?? hechos.at(-1)?.total ?? 40, aciertos: null, fallos: null, estado: 'pendiente',
  }
}
const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Sus asignaturas o, si aún no las ha puesto, las habituales. */
export const nombresAsignaturas = (l: readonly Asignatura[]): string[] => l.length ? l.map((a) => a.nombre) : [...ASIGNATURAS]
export const asignaturaEn = (titulo: string, l: readonly Asignatura[]) => nombresAsignaturas(l).find((a) => llano(titulo).includes(llano(a))) ?? null

export function simulacroNuevo(d: Datos, o: Pick<Ocurrencia, 'titulo' | 'fecha'> & { evento: { id: string } | null }): Simulacro {
  const id = o.evento ? idDeVez(o.evento.id, o.fecha) : crypto.randomUUID(), mini = esMini(o.titulo)
  return d.simulacros.find((s) => s.id === id) ?? {
    id, version: 0, evento_id: o.evento?.id ?? null, titulo: o.titulo, fecha: o.fecha, aciertos: null, fallos: null, percentil: null, puesto: null, participantes: null, por_asignatura: {}, cerrado: false,
    preguntas: preguntasDe(o.titulo) ?? d.simulacros.filter((s) => esMini(s.titulo) === mini).at(-1)?.preguntas ?? (mini ? 100 : d.ajustes.examen_preguntas),
  }
}

export interface PorApuntar { tipo: 'test' | 'simulacro'; id: string; titulo: string; fecha: string; evento: string | null; /** Ya dijo «ahora no». */ luego: boolean }
/** Lo que ha hecho desde ayer y no ha apuntado. Pasado ese tiempo se deja en paz: no insiste. */
export function porApuntar(d: Datos, ahora: number): PorApuntar[] {
  const hoy = hoyEn(ahora), ayer = sumarDias(hoy, -1)
  const salida: PorApuntar[] = []
  for (const o of ocurrencias(d, ayer, hoy)) {
    if (o.fin > ahora || o.fecha < ayer || (o.categoria.id !== 'test' && o.categoria.id !== 'simulacro')) continue
    const tipo = o.categoria.id, id = idDeVez(o.evento!.id, o.fecha)
    const t = tipo === 'test' ? d.tests.find((x) => x.id === id) : undefined, s = tipo === 'simulacro' ? d.simulacros.find((x) => x.id === id) : undefined
    if (t ? t.estado !== 'pendiente' : s?.cerrado) continue
    salida.push({ tipo, id, titulo: o.titulo, fecha: o.fecha, evento: o.evento!.id, luego: !!t || !!s })
  }
  for (const t of d.tests) if (t.estado === 'pendiente' && hoyEn(Date.parse(t.hecho_en)) >= ayer && !salida.some((x) => x.id === t.id))
    salida.push({ tipo: 'test', id: t.id, titulo: t.asignatura ? `Test de ${t.asignatura}` : 'Test', fecha: hoyEn(Date.parse(t.hecho_en)), evento: null, luego: true })
  return salida
}

// ------------------------------------------------------------------ vueltas
export const ORDINALES = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima', 'Undécima', 'Duodécima'] as const
/** El plan más habitual tiene cinco. Las fechas las pone ella. */
export const VUELTAS_DE_SERIE = 5
export function vueltasDe(l: readonly Vuelta[]): Vuelta[] {
  return l.length ? [...l].sort((a, b) => a.numero - b.numero) : Array.from({ length: VUELTAS_DE_SERIE }, (_, i) => ({ id: `00000000-0000-4000-8000-00000000c00${i + 1}`, version: 0, numero: i + 1, desde: null, hasta: null }))
}
export const vistos = (a: Asignatura, vuelta: number) => a.temas.filter((t) => t.vistas[vuelta]).length
export const terminada = (a: Asignatura, vuelta: number) => a.temas.length > 0 && vistos(a, vuelta) === a.temas.length

export interface EstadoVuelta {
  numero: number; hechas: number; asignaturas: number; temas: number; vistos: number; parte: number
  desde: string | null; hasta: string | null
  /** Temas por semana: los que harían falta y los de las dos últimas semanas. */
  necesario: number | null; real: number
  ritmo: 'sin-fechas' | 'hecha' | 'a-tiempo' | 'justo'
}
export function estadoVuelta(d: Pick<Datos, 'asignaturas' | 'vueltas' | 'perfil'>, hoy: string, numero = d.perfil.vuelta): EstadoVuelta {
  const v = vueltasDe(d.vueltas).find((x) => x.numero === numero), l = d.asignaturas
  const temas = l.reduce((n, a) => n + a.temas.length, 0), hechos = l.reduce((n, a) => n + vistos(a, numero), 0), faltan = temas - hechos
  const hace = sumarDias(hoy, -14)
  const real = l.reduce((n, a) => n + a.temas.filter((t) => { const f = t.vistas[numero]; return f && f > hace && f <= hoy }).length, 0) / 2
  const desde = v?.desde ?? null, hasta = v?.hasta ?? null
  const quedan = hasta ? diasEntre(hoy, hasta) + 1 : null
  const necesario = quedan === null ? null : faltan / (Math.max(quedan, 1) / 7)
  const parte = temas ? hechos / temas : 0
  // Va a tiempo si lleva la parte que toca, con un poco de manga ancha, o si al ritmo actual llega.
  const toca = desde && hasta && hasta > desde ? Math.min(1, Math.max(0, diasEntre(desde, hoy) / diasEntre(desde, hasta))) : 0
  const ritmo = temas && !faltan ? 'hecha' : necesario === null || !temas ? 'sin-fechas' : (quedan! > 0 && (real >= necesario || (desde && parte >= toca - .05))) ? 'a-tiempo' : 'justo'
  return { numero, hechas: l.filter((a) => terminada(a, numero)).length, asignaturas: l.length, temas, vistos: hechos, parte, desde, hasta, necesario, real, ritmo }
}

/** Marca o desmarca temas. Al terminar la asignatura se pone sola la fecha del primer repaso. */
export function marcarTemas(a: Asignatura, cuales: readonly number[], vuelta: number, visto: boolean, hoy: string, intervalos: readonly number[]): Asignatura {
  const temas = a.temas.map((t, i) => {
    if (!cuales.includes(i)) return t
    const { [vuelta]: antes, ...resto } = t.vistas
    return { ...t, vistas: visto ? { ...resto, [vuelta]: antes ?? hoy } : resto }
  })
  const n = { ...a, temas }
  if (!terminada(a, vuelta) && terminada(n, vuelta)) return { ...n, repaso: sumarDias(hoy, intervalos[0]!), repasos: 0 }
  if (terminada(a, vuelta) && !terminada(n, vuelta) && !a.repasos) return { ...n, repaso: null }
  return n
}

// ------------------------------------------------------------------ repasos espaciados
/** Repasado: el siguiente toca más tarde y, después del último, ya no hay más. */
export function repasado<T extends { repaso: string | null; repasos: number }>(x: T, hoy: string, intervalos: readonly number[]): T {
  const repasos = x.repasos + 1, dias = intervalos[repasos]
  return { ...x, repasos, repaso: dias === undefined ? null : sumarDias(hoy, dias) }
}
export const paraHoy = <T extends { repaso: string | null }>(l: readonly T[], hoy: string) => l.filter((x) => x.repaso !== null && x.repaso <= hoy)

/** Acierto en test de una asignatura, en tanto por ciento. */
export function aciertoDe(nombre: string, tests: readonly Test[]): number | null {
  const l = tests.filter((t) => t.estado === 'hecho' && t.asignatura === nombre), total = l.reduce((n, t) => n + t.total, 0)
  return total ? porciento(l.reduce((n, t) => n + t.aciertos!, 0), total) : null
}

// ------------------------------------------------------------------ simulacros
export const cerrados = (l: readonly Simulacro[]) => l.filter((s) => s.cerrado && s.aciertos !== null && s.fallos !== null).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
/** Solo se comparan los que tienen las mismas preguntas. */
export const comparables = (l: readonly Simulacro[], s: Pick<Simulacro, 'preguntas'>) => cerrados(l).filter((x) => x.preguntas === s.preguntas)
export const netasDe = (s: Simulacro, restan: number) => netas(s.aciertos ?? 0, s.fallos ?? 0, restan)
export function tituloResultado(s: Simulacro, l: readonly Simulacro[], restan: number): { titulo: string; detalle: string; celebra: boolean } {
  const antes = comparables(l, s).filter((x) => x.id !== s.id && x.fecha <= s.fecha), n = netasDe(s, restan), ultimo = antes.at(-1)
  if (!ultimo) return { titulo: 'Simulacro cerrado', detalle: `Ya tienes con qué comparar los de ${s.preguntas} preguntas`, celebra: true }
  const d = Math.round((n - netasDe(ultimo, restan)) * 10) / 10
  const cambio = d === 0 ? 'Las mismas netas que el anterior' : `${conComa(Math.abs(d))} netas ${d > 0 ? 'más' : 'menos'} que el anterior`
  if (antes.every((x) => netasDe(x, restan) < n)) return { titulo: 'Tu mejor resultado', detalle: cambio, celebra: true }
  return d >= 0 ? { titulo: 'Vas sumando', detalle: cambio, celebra: true } : { titulo: 'Ya sabes qué repasar', detalle: cambio, celebra: false }
}

/** Inversa de la normal, con la aproximación de Acklam. Solo sirve para situar el punto en el dibujo. */
function probit(p: number): number {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924], b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857]
  const c = [-.00778489400243029, -.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878], d = [.00778469570904146, .32246712907004, 2.445134137143, 3.75440866190742]
  const cola = (q: number) => (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) / ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
  if (p < .02425) return cola(Math.sqrt(-2 * Math.log(p)))
  if (p > .97575) return -cola(Math.sqrt(-2 * Math.log(1 - p)))
  const q = p - .5, r = q * q
  return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) / (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
}
/** La campana del percentil. Es un dibujo: no son las notas de los demás. */
export function campana(percentil: number, ancho: number, alto: number) {
  const LIM = 2.9, z = Math.max(-LIM, Math.min(LIM, probit(Math.max(.001, Math.min(.999, percentil / 100)))))
  const x = (k: number) => ((k + LIM) / (2 * LIM)) * ancho, y = (k: number) => alto - Math.exp((-k * k) / 2) * alto
  const tramo = (de: number, a: number) => Array.from({ length: 41 }, (_, i) => { const k = de + ((a - de) * i) / 40; return `${i ? 'L' : 'M'}${x(k).toFixed(1)} ${y(k).toFixed(1)}` }).join('')
  const hasta = tramo(-LIM, z)
  return { hasta, desde: tramo(z, LIM), relleno: `${hasta}L${x(z).toFixed(1)} ${alto}L0 ${alto}Z`, punto: [x(z), y(z)] as const }
}

// ------------------------------------------------------------------ colocar repasos en la semana
export interface RepasoPropuesto { error: ErrorMir; titulo: string; minutos: number; a: Hueco | null; opciones: Hueco[] }
const MINUTOS = [20, 25, 40]
/** Busca sitio de verdad para repasar lo que más se repite, sin pisar nada ni gastar el día libre. */
export function proponerRepasos(d: Datos, errores: readonly ErrorMir[], ahora: number, elegidos: ReadonlyMap<string, number> = new Map()): { repasos: RepasoPropuesto[]; cambios: Cambio[] } {
  const cambios: Cambio[] = [], repasos: RepasoPropuesto[] = []
  let datos = d
  for (const e of [...errores].sort((a, b) => b.veces - a.veces)) {
    const minutos = MINUTOS[Math.min(e.veces, 3) - 1]!
    const opciones = buscarHuecos(datos, { minutos, esfuerzo: 3, desde: sumarDias(hoyEn(ahora), 1), dias: 7, ahora, respetarLibres: true })
    const a = opciones.find((h) => h.inicio === elegidos.get(e.id)) ?? opciones[0] ?? null
    repasos.push({ error: e, titulo: e.concepto, minutos, a, opciones: opciones.slice(0, 6) })
    if (!a) continue
    // El evento usa el identificador del error: si se vuelve a cerrar, se cambia y no se duplica.
    const c = [
      poner('eventos', nuevoEvento({ id: e.id, version: datos.eventos.find((x) => x.id === e.id)?.version ?? 0, titulo: `Repaso: ${e.concepto}`.slice(0, 200), categoria: 'estudio', minutos, inicio: new Date(a.inicio).toISOString(), esfuerzo: 3 })),
      poner('errores', { ...e, repaso: a.fecha }),
    ]
    cambios.push(...c)
    datos = aplicar(datos, c)
  }
  return { repasos, cambios }
}

/** El hueco para corregir un simulacro: ese mismo día si cabe y, si se repite, siempre justo después. */
export function correccionDe(d: Datos, e: Evento, ahora: number): Evento {
  const minutos = 90, inicio = Date.parse(e.inicio), fin = sumarReloj(inicio, e.minutos), fecha = hoyEn(inicio)
  const con = aplicar(d, [poner('eventos', e)])
  const hueco = e.regla ? undefined : buscarHuecos(con, { minutos, esfuerzo: 3, desde: fecha, dias: 3, ahora: Math.max(ahora, fin) })[0]
  return nuevoEvento({ titulo: 'Corrección', categoria: 'estudio', minutos, inicio: new Date(hueco?.inicio ?? fin).toISOString(), regla: e.regla, hasta: e.hasta, esfuerzo: 3 })
}

export const MOTIVO: Record<Motivo, string> = { 'no-sabia': 'No lo sabía', confundi: 'Lo confundí', 'lei-mal': 'Leí mal', dude: 'Dudé' }

// ------------------------------------------------------------------ TFG
/** Propone los hitos hacia atrás desde la entrega. Lo que ya habría pasado se queda en hoy. */
export function hitosDesde(entrega: string, hoy: string): Pick<Hito, 'nombre' | 'fecha' | 'confirmada'>[] {
  const quedan = Math.max(0, diasEntre(hoy, entrega))
  const en = (parte: number) => sumarDias(hoy, Math.round(quedan * parte))
  return [
    { nombre: 'Índice', fecha: en(.12), confirmada: false }, { nombre: 'Bibliografía', fecha: en(.3), confirmada: false }, { nombre: 'Borrador', fecha: en(.65), confirmada: false },
    { nombre: 'Entrega', fecha: entrega, confirmada: true }, { nombre: 'Defensa', fecha: null, confirmada: false },
  ]
}
