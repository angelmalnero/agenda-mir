import { useState } from 'react'
import { cerrarNota, resolver, useCola } from '../datos/cola'
import { Dialogo } from './Dialogo'

/** Lo que se acaba de hacer, con su "Deshacer", y los choques con otro dispositivo. */
export function Avisos() {
  const { nota, choques } = useCola()
  const [abierto, abrir] = useState(false)
  return (
    <>
      <div aria-live="polite" className="avisos pointer-events-none fixed inset-x-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 mx-auto grid max-w-md gap-2 tableta:bottom-6">
        {choques.length > 0 && (
          <div className="aviso pointer-events-auto flex items-center justify-between gap-3 shadow-lg">
            <span>Algo cambió también en otro dispositivo.</span>
            <button className="boton plano" onClick={() => abrir(true)}>Ver</button>
          </div>
        )}
        {nota && (
          <div className="pointer-events-auto flex min-h-13 items-center justify-between gap-3 rounded-2xl bg-[#083b37] py-1.5 pr-2 pl-4 text-white shadow-lg" role={nota.problema ? 'alert' : undefined}>
            <span>{nota.texto}</span>
            {nota.deshacer
              ? <button className="min-h-11 rounded-xl border-0 bg-transparent px-3 font-semibold text-miel" onClick={nota.deshacer}>Deshacer</button>
              : <button className="min-h-11 rounded-xl border-0 bg-transparent px-3 text-white" onClick={cerrarNota}>Cerrar</button>}
          </div>
        )}
      </div>
      {abierto && choques.length > 0 && (
        <Dialogo titulo="¿Con cuál te quedas?" alCerrar={() => abrir(false)}>
          <p className="mt-0">Cambiaste esto aquí y también en otro dispositivo. No se ha perdido nada:</p>
          <ul className="my-3 grid gap-1 pl-5">{choques.map((c) => <li key={c.id}>{c.texto ?? 'Un cambio de este dispositivo'}</li>)}</ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="boton coral" onClick={() => { resolver(true); abrir(false) }}>Con lo de aquí</button>
            <button className="boton plano" onClick={() => { resolver(false); abrir(false) }}>Con lo del otro</button>
          </div>
        </Dialogo>
      )}
    </>
  )
}
