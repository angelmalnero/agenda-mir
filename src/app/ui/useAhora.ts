import { useSyncExternalStore } from 'react'

// Un único reloj para toda la app, que cambia al cambiar el minuto y al volver a la pantalla.
let ahora = new Date()
const oyentes = new Set<() => void>()
let espera: ReturnType<typeof setTimeout> | undefined

function tic() {
  ahora = new Date()
  oyentes.forEach((f) => f())
  clearTimeout(espera)
  espera = setTimeout(tic, 60_000 - (Date.now() % 60_000) + 50)
}
const alVolver = () => { if (document.visibilityState === 'visible') tic() }

function suscribir(f: () => void) {
  if (oyentes.size === 0) {
    document.addEventListener('visibilitychange', alVolver)
    espera = setTimeout(tic, 60_000 - (Date.now() % 60_000) + 50)
  }
  oyentes.add(f)
  return () => {
    oyentes.delete(f)
    if (oyentes.size === 0) { document.removeEventListener('visibilitychange', alVolver); clearTimeout(espera) }
  }
}
export const useAhora = () => useSyncExternalStore(suscribir, () => ahora)
