import { useSyncExternalStore } from 'react'
import type { Tamano } from '../../compartido/panel'

// Los mismos cortes que en los estilos.
const tableta = matchMedia('(width >= 44rem)'), pc = matchMedia('(width >= 72rem)')
const suscribir = (f: () => void) => { tableta.addEventListener('change', f); pc.addEventListener('change', f); return () => { tableta.removeEventListener('change', f); pc.removeEventListener('change', f) } }
export const useTamano = (): Tamano => useSyncExternalStore(suscribir, () => (pc.matches ? 'pc' : tableta.matches ? 'tablet' : 'movil'))
