import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { clear, createStore, del, get, set } from 'idb-keyval'
import type { Ajustes, Inicio } from '../../compartido/valores'
import { api, ErrorApi } from './api'

const DIA = 86_400_000
export const cliente = new QueryClient({
  defaultOptions: {
    queries: { gcTime: 30 * DIA, staleTime: 30_000, networkMode: 'offlineFirst', retry: (n, e) => n < 2 && !(e instanceof ErrorApi && e.estado >= 400 && e.estado < 500) },
  },
})
const almacen = createStore('agenda', 'consultas')
export const persistencia = createAsyncStoragePersister({
  key: 'cache',
  storage: { getItem: async (k) => (await get<string>(k, almacen)) ?? null, setItem: (k, v) => set(k, v, almacen), removeItem: (k) => del(k, almacen) },
})
export const CADUCA = 30 * DIA

export async function borrarDatosLocales() {
  cliente.clear()
  await clear(almacen)
}

export const useInicio = (id: string) => useQuery({ queryKey: ['inicio', id], queryFn: () => api<Inicio>('/inicio') })

/** El cambio se ve al momento. Si el servidor lo rechaza, se deshace. */
export function useCambiarAjustes(id: string) {
  const c = useQueryClient()
  const clave = ['inicio', id]
  return useMutation({
    mutationFn: (v: Partial<Ajustes>) => api<Ajustes>('/ajustes', 'PATCH', v),
    onMutate: async (v) => {
      await c.cancelQueries({ queryKey: clave })
      const antes = c.getQueryData<Inicio>(clave)
      if (antes) c.setQueryData<Inicio>(clave, { ...antes, ajustes: { ...antes.ajustes, ...v } })
      return { antes }
    },
    onError: (_e, _v, x) => { if (x?.antes) c.setQueryData(clave, x.antes) },
    onSettled: () => c.invalidateQueries({ queryKey: clave }),
  })
}
