import type { ReactNode } from 'react'
import { CONSEJOS } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Fonen } from './Fonen'

/** Un solo consejo, la primera vez que abre una pantalla, pegado al botón del que habla. */
export function Consejo({ de, lado = 'abajo', children }: { de: (typeof CONSEJOS)[number]; lado?: 'abajo' | 'abajo-derecha' | 'arriba-izquierda' | 'menu'; children: ReactNode }) {
  const perfil = useDatos()?.perfil
  if (!perfil?.bienvenida_en || perfil.consejos.includes(de)) return null
  const cerrar = () => guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { consejos: [...perfil.consejos, de] } }])
  return (
    <button type="button" className={`consejo consejo-${lado}`} onClick={cerrar} aria-label={`Consejo de Fonen: ${String(children)} Toca para cerrarlo.`}>
      <Fonen quieto className="h-12 w-10.5" /><span>{children}<b className="mt-0.5 block font-semibold underline underline-offset-4">Vale</b></span>
    </button>
  )
}
