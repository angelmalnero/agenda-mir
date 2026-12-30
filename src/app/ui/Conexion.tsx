import { useSyncExternalStore } from 'react'

const oir = (f: () => void) => {
  addEventListener('online', f); addEventListener('offline', f)
  return () => { removeEventListener('online', f); removeEventListener('offline', f) }
}
export function Conexion() {
  const hay = useSyncExternalStore(oir, () => navigator.onLine)
  if (hay) return null
  return <p role="status" className="aviso fixed inset-x-4 top-[calc(.75rem+env(safe-area-inset-top))] z-20 m-0 mx-auto max-w-md shadow-lg"><b className="font-semibold">Sin conexión.</b> Puedes mirar lo guardado. Para cambiar algo hace falta red.</p>
}
