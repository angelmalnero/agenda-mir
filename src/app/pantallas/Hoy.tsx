import { useEffect } from 'react'
import { Link } from 'react-router'
import { dentroDe, esInvierno, fechaLarga, minutosDelDia } from '../../compartido/tiempo'
import { useAjustes } from '../datos/aspecto'
import { usePermisos } from '../datos/sesion'
import { Fonen, type EstadoFonen } from '../ui/Fonen'
import { Monitor } from '../ui/Monitor'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

const estadoFonen = (min: number): EstadoFonen =>
  dentroDe(min, '23:30', '07:00') ? 'duerme' : dentroDe(min, '21:30', '23:30') ? 'bosteza' : 'normal'

export function Hoy() {
  const ahora = useAhora()
  const { mostrar_fonen } = useAjustes(usePermisos().id)
  useEffect(() => { performance.mark('hoy-visible') }, [])
  return (
    <Pantalla
      nombre="Hoy"
      titulo={<>
        <span className="mb-1.5 block text-[.9375rem] leading-[1.35] font-normal tracking-normal text-sobre-verde-2 [text-shadow:none] pc:hidden">{fechaLarga(ahora)}</span>
        <span className="block text-[2.125rem] leading-[1.05] tableta:text-[clamp(2.25rem,4.4vw,3.875rem)] tableta:leading-[1.03]">Tu día está<br />en blanco</span>
      </>}
      cabecera={
        <div className="relative mt-4.5 tableta:mt-6.5">
          {mostrar_fonen && (
            <Fonen estado={estadoFonen(minutosDelDia(ahora))} accesorios={esInvierno(ahora) ? ['bufanda'] : []}
              className="absolute right-0.5 bottom-[calc(100%-.75rem)] h-25 w-22 tableta:right-7.5 tableta:bottom-[calc(100%-.5rem)] tableta:h-31 tableta:w-28 pc:h-44 pc:w-39.5" />
          )}
          <Monitor picos={[]} etiqueta="El pulso de tu día, sin nada apuntado todavía." />
        </div>
      }
    >
      <section className="tarjeta max-w-2xl">
        <h2>La base ya está lista</h2>
        <p className="mt-1.5 mb-3.5">La agenda y el tiempo libre llegan en la siguiente entrega. Mientras tanto, déjala a tu gusto.</p>
        <Link to="/mas" className="boton miel">Elegir tema</Link>
      </section>
    </Pantalla>
  )
}
