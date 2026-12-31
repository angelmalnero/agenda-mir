import { QueryClient, useQuery } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { clear, createStore, del, get, set } from 'idb-keyval'
import { hoyEn, sumarDias } from '../../compartido/tiempo'
import type { Evento, Inicio } from '../../compartido/valores'
import { api, ErrorApi } from './api'
import { borrarAlInstante, enviar, olvidar, sinEnvios } from './cola'

const DIA = 86_400_000
export const cliente = new QueryClient({
  defaultOptions: {
    // Más de 24 días no caben en un temporizador del navegador: saltaría al instante y borraría lo guardado.
    queries: { gcTime: 20 * DIA, staleTime: 30_000, networkMode: 'offlineFirst', retry: (n, e) => n < 2 && !(e instanceof ErrorApi && (e.estado === 0 || (e.estado >= 400 && e.estado < 500))) },
  },
})
export const almacen = createStore('agenda', 'consultas')
export const persistencia = createAsyncStoragePersister({
  key: 'cache',
  storage: { getItem: async (k) => (await get<string>(k, almacen)) ?? null, setItem: (k, v) => set(k, v, almacen), removeItem: (k) => del(k, almacen) },
})
export const CADUCA = 30 * DIA

export async function borrarDatosLocales() {
  olvidar()
  borrarAlInstante()
  cliente.clear()
  await clear(almacen)
}

export const claveInicio = (id: string) => ['inicio', id] as const
/** Lo que se guarda en el dispositivo: mes y medio atrás y más de medio año por delante. */
const ATRAS = 45, DELANTE = 200

/** Primero se sube lo pendiente y después se lee, sin que se crucen. */
const leer = async <T,>(ruta: string) => { await enviar(); return sinEnvios(() => api<T>(ruta)) }

export const useInicio = (id: string) => useQuery({
  queryKey: claveInicio(id),
  queryFn: () => { const hoy = hoyEn(Date.now()); return leer<Inicio>(`/inicio?desde=${sumarDias(hoy, -ATRAS)}&hasta=${sumarDias(hoy, DELANTE)}`) },
  refetchInterval: 5 * 60_000,
})

/** Semanas o meses que quedan fuera de lo guardado. Se piden solo al mirarlos. */
export function useFuera(id: string, desde: string, hasta: string) {
  const i = cliente.getQueryData<Inicio>(claveInicio(id))
  const q = useQuery({
    queryKey: ['eventos', id, desde, hasta],
    queryFn: () => leer<Evento[]>(`/eventos?desde=${desde}&hasta=${hasta}`),
    enabled: !!i && (desde < i.desde || hasta > i.hasta),
  })
  return q.isLoading ? 'cargando' : q.isError && !q.data ? 'sin-datos' : 'listo'
}
