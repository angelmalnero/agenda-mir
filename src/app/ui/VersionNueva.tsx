import { useRegisterSW } from 'virtual:pwa-register/react'

/** Nunca recarga por su cuenta: podría cortar algo a medias. */
export function VersionNueva() {
  const { needRefresh: [hay], updateServiceWorker } = useRegisterSW()
  if (!hay) return null
  return (
    <div role="status" className="aviso fixed inset-x-4 bottom-24 z-20 mx-auto flex max-w-md items-center justify-between gap-3 shadow-lg tableta:bottom-6">
      Hay una versión nueva.<button className="boton plano" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
    </div>
  )
}
