import { aInstante, aMinutos, diaSemana, diasEntre, hoyEn, sumarDias, ZONA } from './tiempo'
import { fechasDe, horaDeInicio, type Ocurrencia } from './agenda'
import type { Ajustes, Animo, Apunte, Asignatura, Bloque, Categoria, Datos, ErrorMir, Evento, Habito, Hecho, Hito, Nota, Pausa, Pendiente, Perfil, Plantilla, Prioridad, Rotacion, Sesion, Simulacro, Tarea, Test, Vuelta } from './valores'

export interface Tablas { categorias: Categoria; eventos: Evento; prioridades: Prioridad; plantillas: Plantilla; pausas: Pausa; sesiones: Sesion; apuntes: Apunte
  asignaturas: Asignatura; vueltas: Vuelta; tests: Test; simulacros: Simulacro; errores: ErrorMir; rotaciones: Rotacion; hitos: Hito; tareas: Tarea; notas: Nota
  pendientes: Pendiente; habitos: Habito; animos: Animo; hechos: Hecho }
export type Tabla = keyof Tablas
export const TABLAS = ['categorias', 'eventos', 'prioridades', 'plantillas', 'pausas', 'sesiones', 'apuntes', 'asignaturas', 'vueltas', 'tests', 'simulacros', 'errores', 'rotaciones', 'hitos', 'tareas', 'notas', 'pendientes', 'habitos', 'animos', 'hechos'] as const satisfies readonly Tabla[]

/** `version` es la que tenía la fila al cambiarla: 0 si es nueva. Se guarda la fila entera. */
export type Cambio =
  | { [T in Tabla]: { tabla: T; tipo: 'poner'; datos: Tablas[T] } }[Tabla]
  | { tabla: Tabla; tipo: 'borrar'; id: string; version: number }
  | { tabla: 'ajustes'; tipo: 'poner'; datos: { [K in keyof Ajustes]?: Ajustes[K] | undefined } }
  | { tabla: 'perfiles'; tipo: 'poner'; datos: { [K in keyof Perfil]?: Perfil[K] | undefined } }

export const poner = <T extends Tabla>(tabla: T, datos: Tablas[T]): Cambio => ({ tabla, tipo: 'poner', datos }) as Cambio
export const borrar = (tabla: Tabla, f: { id: string; version: number }): Cambio => ({ tabla, tipo: 'borrar', id: f.id, version: f.version })

/** Ajustes y perfil no llevan versión: solo hay uno y manda lo último. */
const SUELTO = { ajustes: 'ajustes', perfiles: 'perfil' } as const
export const esSuelto = (c: Cambio): c is Extract<Cambio, { tabla: 'ajustes' | 'perfiles' }> => c.tabla === 'ajustes' || c.tabla === 'perfiles'

/** Lo que responde el servidor. Con choques no se ha guardado nada: `fila` es cómo está ahora (null si se borró). */
export interface FilaDe { tabla: Tabla; id: string; fila: Tablas[Tabla] | null }
export interface Respuesta { choques: FilaDe[]; filas: FilaDe[] }

/** Al empezar una sesión de concentración, la que hubiera acaba en ese momento. La base de datos hace lo mismo. */
function dejarUna(filas: Sesion[], nueva: Sesion): Sesion[] {
  if (nueva.acabada) return filas
  return filas.map((s) => {
    if (s.id === nueva.id || s.acabada) return s
    const u = s.tramos.at(-1)!
    return { ...s, version: s.version + 1, acabada: true, tramos: u.fin ? s.tramos : [...s.tramos.slice(0, -1), { ...u, fin: Date.parse(u.inicio) > Date.parse(nueva.empezada) ? u.inicio : nueva.empezada }] }
  })
}

type Guardado = Pick<Datos, Tabla | 'ajustes' | 'perfil'>
/** Lo mismo que hará la base de datos, para verlo al instante y sin conexión. */
export function aplicar<D extends Guardado>(d: D, cambios: readonly Cambio[]): D {
  const n = { ...d } as D
  for (const c of cambios) {
    if (esSuelto(c)) { const k = SUELTO[c.tabla]; (n as Record<string, unknown>)[k] = { ...n[k], ...c.datos }; continue }
    const filas = n[c.tabla] as { id: string; version: number }[]
    const id = c.tipo === 'poner' ? c.datos.id : c.id
    const i = filas.findIndex((f) => f.id === id)
    const copia = [...filas]
    if (c.tipo === 'borrar') { if (i >= 0) copia.splice(i, 1) }
    else { const f = { ...c.datos, version: c.datos.version + 1 }; if (i >= 0) copia[i] = f; else copia.push(f) }
    ;(n as Record<Tabla, unknown>)[c.tabla] = c.tabla === 'sesiones' && c.tipo === 'poner' ? dejarUna(copia as Sesion[], c.datos) : copia
  }
  return n
}

/** Los cambios que devuelven todo a como estaba en `antes`. */
export function deshacer(antes: Guardado, cambios: readonly Cambio[]): Cambio[] {
  const despues = aplicar(antes, cambios)
  const vistos = new Set<string>()
  return [...cambios].reverse().flatMap((c): Cambio[] => {
    if (esSuelto(c)) { const era = antes[SUELTO[c.tabla]] as unknown as Record<string, unknown>; return [{ ...c, datos: Object.fromEntries(Object.keys(c.datos).map((k) => [k, era[k]])) } as Cambio] }
    const id = c.tipo === 'poner' ? c.datos.id : c.id
    if (vistos.has(c.tabla + id)) return []
    vistos.add(c.tabla + id)
    const era = (antes[c.tabla] as { id: string; version: number }[]).find((f) => f.id === id)
    const es = (despues[c.tabla] as { id: string; version: number }[]).find((f) => f.id === id)
    if (!era) return es ? [borrar(c.tabla, es)] : []
    return [poner(c.tabla, { ...era, version: es?.version ?? 0 } as never)]
  })
}

// ------------------------------------------------------------------ eventos y series
export const nuevoEvento = (v: Partial<Evento> & Pick<Evento, 'titulo' | 'categoria' | 'inicio' | 'minutos'>): Evento => ({
  id: crypto.randomUUID(), version: 0, zona: ZONA, regla: null, hasta: null, excepciones: [], serie_id: null, fecha_original: null, plantilla_id: null,
  lugar: null, con: null, viaje: 0, notas: null, esfuerzo: null, movible: null, ...v,
})
const instante = (fecha: string, min: number) => new Date(aInstante(fecha, min)).toISOString()

export type Alcance = 'este' | 'siguientes' | 'todos'
/** Lo que se puede cambiar de un evento. `inicio` es el de la vez que se está editando. */
export type Edicion = Partial<Omit<Evento, 'id' | 'version' | 'zona' | 'excepciones' | 'serie_id' | 'fecha_original' | 'plantilla_id'>>

function sinEsaVez(serie: Evento, fecha: string): Evento {
  return { ...serie, excepciones: [...serie.excepciones, fecha].sort() }
}
/** Mueve los días de la semana de una regla cuando se arrastra la serie a otro día. */
function girar(regla: string, dias: number): string {
  if (dias % 7 === 0) return regla
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
  return regla.replace(/BYDAY=([A-Z,]+)/, (_, l: string) => `BYDAY=${l.split(',').map((x) => D[(D.indexOf(x) + dias + 70) % 7]).sort((a, b) => D.indexOf(a!) - D.indexOf(b!)).join(',')}`)
    .replace(/BYMONTHDAY=\d+/, '')
    .replace(/;$/, '')
}

export function editarEvento(todos: readonly Evento[], e: Evento, fecha: string, v: Edicion, alcance: Alcance = 'este'): Cambio[] {
  if (!e.regla) return [poner('eventos', { ...e, ...v })]
  const inicio = v.inicio ?? instante(fecha, horaDeInicio(e))
  if (alcance === 'este') {
    const { regla: _r, hasta: _h, ...resto } = v
    void _r; void _h
    return [
      poner('eventos', sinEsaVez(e, fecha)),
      poner('eventos', { ...e, ...resto, inicio, id: crypto.randomUUID(), version: 0, regla: null, hasta: null, excepciones: [], serie_id: e.id, fecha_original: fecha }),
    ]
  }
  const nuevaFecha = hoyEn(Date.parse(inicio))
  const salto = diasEntre(fecha, nuevaFecha)
  const regla = v.regla !== undefined ? v.regla : girar(e.regla, salto)
  const mover = (f: string) => sumarDias(f, salto)
  const primera = hoyEn(Date.parse(e.inicio))
  const min = horaDeInicio({ ...e, inicio })

  if (alcance === 'todos' || fecha === primera) {
    return [poner('eventos', { ...e, ...v, regla, inicio: instante(mover(primera), min), excepciones: e.excepciones.map(mover) })]
  }
  const nueva: Evento = {
    ...e, ...v, regla, inicio, id: crypto.randomUUID(), version: 0,
    excepciones: e.excepciones.filter((f) => f >= fecha).map(mover),
  }
  return [
    poner('eventos', { ...e, hasta: sumarDias(fecha, -1), excepciones: e.excepciones.filter((f) => f < fecha) }),
    poner('eventos', nueva),
    ...todos.filter((x) => x.serie_id === e.id && x.fecha_original! >= fecha).map((x) => poner('eventos', { ...x, serie_id: nueva.id })),
  ]
}

export function borrarEvento(todos: readonly Evento[], e: Evento, fecha: string, alcance: Alcance = 'este'): Cambio[] {
  if (!e.regla) return [borrar('eventos', e)]
  const sueltas = todos.filter((x) => x.serie_id === e.id)
  if (alcance === 'este') return [poner('eventos', sinEsaVez(e, fecha))]
  if (alcance === 'todos' || fecha === hoyEn(Date.parse(e.inicio))) return [...sueltas.map((x) => borrar('eventos', x)), borrar('eventos', e)]
  return [
    poner('eventos', { ...e, hasta: sumarDias(fecha, -1), excepciones: e.excepciones.filter((f) => f < fecha) }),
    ...sueltas.filter((x) => x.fecha_original! >= fecha).map((x) => borrar('eventos', x)),
  ]
}

export const moverOcurrencia = (todos: readonly Evento[], o: Ocurrencia, inicio: number, minutos = o.evento!.minutos, alcance: Alcance = 'este'): Cambio[] =>
  editarEvento(todos, o.evento!, o.fecha, { inicio: new Date(inicio).toISOString(), minutos }, alcance)

// ------------------------------------------------------------------ plantillas de semana
const LETRAS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
export const reglaSemanal = (dias: readonly number[], cada = 1): string =>
  `FREQ=WEEKLY${cada > 1 ? `;INTERVAL=${cada}` : ''};BYDAY=${[...new Set(dias)].sort().map((d) => LETRAS[d - 1]).join(',')}`

/**
 * Pone una plantilla en unas fechas. Lo que venía de otra plantilla se interrumpe esos días y sigue después;
 * lo que ella añadió a mano no se toca.
 */
export function aplicarPlantilla(todos: readonly Evento[], p: Plantilla, desde: string, hasta: string): Cambio[] {
  const salida: Cambio[] = []
  for (const e of todos) {
    if (!e.plantilla_id || !e.regla) continue
    const primera = hoyEn(Date.parse(e.inicio))
    if (primera > hasta || (e.hasta && e.hasta < desde)) continue
    const sigue = !e.hasta || e.hasta > hasta
    if (primera < desde) salida.push(poner('eventos', { ...e, hasta: sumarDias(desde, -1) }))
    if (sigue) {
      const despues = fechasDe(e, sumarDias(hasta, 1), sumarDias(hasta, 400))[0]
      if (despues) {
        const resto = { ...e, inicio: instante(despues, horaDeInicio(e)) }
        salida.push(poner('eventos', primera < desde ? { ...resto, id: crypto.randomUUID(), version: 0 } : resto))
        continue
      }
    }
    if (primera >= desde) salida.push(borrar('eventos', e))
  }
  const grupos = new Map<string, Bloque[]>()
  for (const b of p.bloques) {
    const k = JSON.stringify([b.inicio, b.minutos, b.titulo, b.categoria, b.lugar])
    grupos.set(k, [...(grupos.get(k) ?? []), b])
  }
  for (const g of grupos.values()) {
    const b = g[0]!, regla = reglaSemanal(g.map((x) => x.dia)), primera = primerDia(regla, desde)
    if (!primera || primera > hasta) continue
    const min = aMinutos(b.inicio)
    salida.push(poner('eventos', nuevoEvento({ titulo: b.titulo, categoria: b.categoria, minutos: b.minutos, lugar: b.lugar, regla, hasta, plantilla_id: p.id, inicio: instante(primera, min) })))
  }
  return salida
}
/** La primera vez que toca una regla semanal desde un día. */
export function primerDia(regla: string, desde: string): string | null {
  const dias = /BYDAY=([A-Z,]+)/.exec(regla)?.[1]?.split(',').map((x) => LETRAS.indexOf(x as 'MO') + 1)
  if (!dias?.length) return desde
  for (let i = 0; i < 7; i++) if (dias.includes(diaSemana(sumarDias(desde, i)))) return sumarDias(desde, i)
  return null
}

/** Vuelve a poner unos cambios encima de lo que hay ahora, para quedarse con "lo mío" tras un choque. */
export function rebasar<D extends Guardado>(d: D, cambios: readonly Cambio[]): Cambio[] {
  const salida: Cambio[] = []
  for (const c of cambios) {
    let n = c
    if (!esSuelto(c)) {
      const id = c.tipo === 'poner' ? c.datos.id : c.id
      const v = (d[c.tabla] as { id: string; version: number }[]).find((f) => f.id === id)?.version
      if (c.tipo === 'poner') n = poner(c.tabla, { ...c.datos, version: v ?? 0 } as never)
      else if (v === undefined) continue
      else n = { ...c, version: v }
    }
    salida.push(n)
    d = aplicar(d, [n])
  }
  return salida
}
/** Pone en la copia local las filas tal como han quedado en el servidor. */
export function ponerFilas<D extends Partial<Record<Tabla, unknown>>>(d: D, filas: readonly FilaDe[], anadir = true): D {
  const n = { ...d } as Record<Tabla, { id: string }[]>
  for (const f of filas) {
    if (!n[f.tabla]) continue
    const i = n[f.tabla].findIndex((x) => x.id === f.id)
    const copia = [...n[f.tabla]]
    if (i >= 0) { if (f.fila) copia[i] = f.fila; else copia.splice(i, 1) } else if (f.fila && anadir) copia.push(f.fila)
    n[f.tabla] = f.tabla === 'sesiones' && f.fila ? dejarUna(copia as Sesion[], f.fila as Sesion) : copia
  }
  return n as unknown as D
}
