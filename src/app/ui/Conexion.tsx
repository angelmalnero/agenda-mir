import { useSyncExternalStore } from 'react'

const oir = (f: () => void) => {
  addEventListener('online', f); addEventListener('offline', f)
  return () => { removeEventListener('online', f); removeEventListener('offline', f) }
}
export function Conexion() {
  const hay = useSyncExternalStore(oir, () => navigator.onLine)
  if (hay) return null
  return <p role="status" className="aviso m-0 mb-4 text-[.9375rem] leading-[1.35] tracking-normal"><b className="font-semibold">Sin conexión.</b> Puedes seguir usándola, lo guardaré al volver la red.</p>
}
