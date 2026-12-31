import { del, entries, set } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import { aplicar, deshacer, esSuelto, ponerFilas, rebasar, type Cambio, type Respuesta } from '../../compartido/cambios'
import type { Evento, Inicio } from '../../compartido/valores'
import { api, ErrorApi } from './api'
import { almacen, claveInicio, cliente } from './consultas'

/**
 * Los cambios se ven al momento y se guardan en el dispositivo; después se suben en orden.
 * Lo que se ve = lo último del servidor + los envíos pendientes.
 */
interface Envio { id: string; clave: string; cambios: Cambio[]; texto: string | null; choque?: boolean }
export interface Nota { texto: string; deshacer: (() => void) | null; problema?: boolean }
interface Estado { cargada: boolean; pendientes: readonly Envio[]; choques: readonly Envio[]; atascada: boolean; nota: Nota | null }

const VACIO: Estado = { cargada: false, pendientes: [], choques: [], atascada: false, nota: null }
let estado = VACIO
let duena: string | null = null
const oyentes = new Set<() => void>()
const poner = (v: Partial<Estado>) => { estado = { ...estado, ...v }; oyentes.forEach((f) => f()) }

const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('cola')
const avisar = () => canal?.postMessage(0)
canal?.addEventListener('message', () => { if (duena) void leerDisco().then(() => cliente.invalidateQueries()) })

const prefijo = () => `envio:${duena}:`

// Escribir en IndexedDB tarda un momento, y si se cierra la app justo entonces el cambio se pierde.
// localStorage guarda al instante, así que cada envío pasa antes por ahí.
const alInstante = {
  poner(e: Envio) { try { localStorage.setItem(e.clave, JSON.stringify(e)) } catch { /* Sin sitio: queda IndexedDB. */ } },
  quitar: (clave: string) => localStorage.removeItem(clave),
  leer: () => Object.keys(localStorage).filter((k) => k.startsWith(prefijo())).flatMap((k): [string, Envio][] => { try { return [[k, JSON.parse(localStorage.getItem(k)!) as Envio]] } catch { return [] } }),
}
/** Al cerrar la sesión, para que no quede nada suyo en el dispositivo. */
export const borrarAlInstante = () => Object.keys(localStorage).filter((k) => k.startsWith('envio:')).forEach(alInstante.quitar)
const quitarEnvio = (clave: string) => { alInstante.quitar(clave); return del(clave, almacen).catch(() => {}) }

async function leerDisco() {
  const rapidos = alInstante.leer()
  const enDisco = (await entries<string, Envio>(almacen).catch(() => [])).filter(([k]) => String(k).startsWith(prefijo()))
  const todos = [...new Map([...rapidos, ...enDisco])].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v)
  poner({ cargada: true, pendientes: todos.filter((e) => !e.choque), choques: todos.filter((e) => e.choque) })
}
/** Recupera lo que quedó sin subir la última vez. */
export function abrirCola(id: string) {
  if (duena === id) return
  duena = id
  void leerDisco().catch(() => poner({ cargada: true })).then(enviar)
}
export function olvidar() { duena = null; poner(VACIO) }

// ------------------------------------------------------------------ lo que se ve
let memoria: { base: Inicio; fuera: string; pendientes: readonly Envio[]; vista: Inicio } | null = null
function vista(): Inicio | undefined {
  if (!duena) return undefined
  const base = cliente.getQueryData<Inicio>(claveInicio(duena))
  if (!base) return undefined
  const extra = cliente.getQueryCache().findAll({ queryKey: ['eventos', duena] }).filter((q) => q.state.data)
  const fuera = extra.map((q) => q.state.dataUpdatedAt + q.queryHash).join()
  if (memoria && memoria.base === base && memoria.fuera === fuera && memoria.pendientes === estado.pendientes) return memoria.vista
  let con = base
  if (extra.length) {
    const hay = new Set(base.eventos.map((e) => e.id))
    con = { ...base, eventos: [...base.eventos, ...extra.flatMap((q) => q.state.data as Evento[]).filter((e) => !hay.has(e.id) && hay.add(e.id))] }
  }
  memoria = { base, fuera, pendientes: estado.pendientes, vista: aplicar(con, estado.pendientes.flatMap((e) => e.cambios)) }
  return memoria.vista
}
const suscribir = (f: () => void) => {
  oyentes.add(f)
  const quitar = cliente.getQueryCache().subscribe(f)
  return () => { oyentes.delete(f); quitar() }
}
/** Los datos de la agenda, con los cambios sin subir ya puestos. undefined la primera vez, hasta que llegan. */
export const useDatos = () => useSyncExternalStore(suscribir, () => (estado.cargada ? vista() : undefined))
export const useCola = () => useSyncExternalStore(suscribir, () => estado)

// ------------------------------------------------------------------ guardar
let ultimo = 0
function encolar(cambios: Cambio[], texto: string | null) {
  ultimo = Math.max(Date.now(), ultimo + 1)
  const id = crypto.randomUUID()
  const e: Envio = { id, clave: `${prefijo()}${ultimo}:${id}`, cambios, texto }
  alInstante.poner(e)
  poner({ pendientes: [...estado.pendientes, e] })
  // La copia rápida se quita cuando ya está en IndexedDB; si falla, se queda.
  void set(e.clave, e, almacen).then(() => alInstante.quitar(e.clave), () => {}).then(enviar)
}

let espera: ReturnType<typeof setTimeout> | undefined
function anotar(nota: Nota) {
  clearTimeout(espera)
  poner({ nota })
  espera = setTimeout(cerrarNota, nota.problema ? 12_000 : 7000)
}
export const cerrarNota = () => { clearTimeout(espera); poner({ nota: null }) }

/** Guarda unos cambios. Con `texto`, lo dice abajo y deja deshacerlo. */
export function guardar(cambios: Cambio[], texto: string | null = null) {
  const antes = vista()
  if (!antes || !cambios.length) return
  const vuelta = deshacer(antes, cambios)
  encolar(cambios, texto)
  if (texto) anotar({ texto, deshacer: () => { const v = vista(); if (v) encolar(rebasar(v, vuelta), null); anotar({ texto: 'Como estaba', deshacer: null }) } })
}

// ------------------------------------------------------------------ subir
export const sinEnvios = <T,>(f: () => Promise<T>): Promise<T> => navigator.locks.request('cola', f)

let enMarcha: Promise<void> | null = null
/** Ya subidos, pero aún en el dispositivo por si se recarga. */
const subidos = new Set<string>()
const olvidarSubido = (clave: string) => { subidos.delete(clave); return quitarEnvio(clave) }
let reintento: ReturnType<typeof setTimeout> | undefined
/** Ha vuelto la red durante un intento: si falla, se repite sin esperar. */
let insistir = false
export function enviar(): Promise<void> {
  return (enMarcha ??= subir().finally(() => { enMarcha = null; if (estado.pendientes.length && !estado.atascada && duena) void enviar() }))
}
async function subir() {
  if (!estado.pendientes.length) return
  clearTimeout(reintento)
  insistir = false
  await sinEnvios(async () => {
    while (duena && estado.pendientes[0]) {
      const quien = duena, e = estado.pendientes[0]
      const quitar = () => estado.pendientes.filter((x) => x !== e)
      try {
        const r = await api<Respuesta>('/cambios', 'POST', { id: e.id, cambios: e.cambios })
        if (duena !== quien) return
        confirmar(quien, r, e.cambios)
        poner({ pendientes: quitar(), atascada: false })
        // Se borra cuando lo confirmado ya está en la caché del dispositivo. Si se recarga antes, repetirlo no hace nada.
        subidos.add(e.clave)
        setTimeout(() => void olvidarSubido(e.clave), 3000)
      } catch (x) {
        if (duena !== quien) return
        const error = x instanceof ErrorApi ? x : new ErrorApi(0, 'fallo')
        if (error.estado === 409) {
          const r = error.cuerpo as Respuesta
          confirmar(quien, { ...r, filas: r.choques }, [])
          const apartado = { ...e, choque: true }
          await set(e.clave, apartado, almacen)
          poner({ pendientes: quitar(), choques: [...estado.choques, apartado] })
        } else if ([400, 413, 422].includes(error.estado)) {
          await quitarEnvio(e.clave)
          poner({ pendientes: quitar() })
          // Lo guardado aquí puede haberse quedado atrás: que lo que se vea sea lo que hay en el servidor.
          void cliente.invalidateQueries({ queryKey: claveInicio(quien) })
          anotar({ texto: 'Ese cambio no se ha podido guardar. Lo he dejado como estaba.', deshacer: null, problema: true })
        } else {
          // Sin red o servidor con problemas: sigue guardado aquí y se vuelve a intentar.
          if (insistir) { insistir = false; continue }
          poner({ atascada: true })
          reintento = setTimeout(() => { poner({ atascada: false }); void enviar() }, 30_000)
          return
        }
      }
      avisar()
    }
  })
}
function confirmar(id: string, r: Respuesta, cambios: Cambio[]) {
  cliente.setQueryData<Inicio>(claveInicio(id), (d) => d && aplicar(ponerFilas(d, r.filas), cambios.filter(esSuelto)))
  cliente.setQueriesData<Evento[]>({ queryKey: ['eventos', id] }, (d) => d && ponerFilas({ eventos: d }, r.filas, false).eventos)
}
const otraVez = () => { insistir = !!enMarcha; if (estado.atascada) poner({ atascada: false }); void enviar() }
addEventListener('online', otraVez)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') otraVez() })

/** Cambia todos los datos de golpe, sin que se mezclen con cambios a medio subir. */
export async function sustituirTodo(hacer: () => Promise<unknown>) {
  if (!estado.cargada) await leerDisco()
  // Lo que esté a medio subir termina antes; si no se puede, no se toca nada.
  if (estado.pendientes.length) await enviar()
  if (estado.pendientes.length || estado.choques.length) throw new Error('pendientes')
  // Que al recargar no se repitan cambios de antes sobre los datos nuevos.
  await Promise.all([...subidos].map(olvidarSubido))
  await sinEnvios(hacer)
  if (!duena) return
  cliente.removeQueries({ queryKey: ['eventos', duena] })
  await cliente.refetchQueries({ queryKey: claveInicio(duena) })
  cerrarNota()
  avisar()
}

// ------------------------------------------------------------------ choques con otro dispositivo
export function resolver(conLoMio: boolean) {
  const v = vista()
  const { choques } = estado
  poner({ choques: [] })
  void Promise.all(choques.map((e) => quitarEnvio(e.clave)))
  if (conLoMio && v) {
    const c = rebasar(v, choques.flatMap((e) => e.cambios))
    if (c.length) encolar(c, null)
  }
  avisar()
}
