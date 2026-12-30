import { useEffect, useRef, type ReactNode } from 'react'

/** Diálogo nativo: atrapa el foco, se cierra con Esc y no inyecta estilos. */
export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby="titulo-dialogo" onCancel={(e) => { e.preventDefault(); alCerrar() }}>
      <h2 id="titulo-dialogo" className="m-0 mb-2 text-xl font-semibold">{titulo}</h2>
      {children}
    </dialog>
  )
}
