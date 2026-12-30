import { useEffect, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import { fechaLarga } from '../../compartido/tiempo'
import { Conexion } from './Conexion'
import { useAhora } from './useAhora'

const Mas = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
)

function MenuInferior() {
  return (
    <nav aria-label="Principal" className="barra-inferior">
      <NavLink to="/" end>Hoy</NavLink>
      <NavLink to="/agenda">Agenda</NavLink>
      <NavLink to="/anadir" aria-label="Añadir" className="coral -mt-5.5 grid size-13.5 place-items-center rounded-[17px]"><Mas /></NavLink>
      <NavLink to="/mir">MIR</NavLink>
      <NavLink to="/mas">Más</NavLink>
    </nav>
  )
}

function MenuSuperior() {
  const ahora = useAhora()
  return (
    <nav aria-label="Principal" className="barra-superior">
      <NavLink to="/" end>Hoy</NavLink>
      <NavLink to="/agenda">Agenda</NavLink>
      <NavLink to="/mir">MIR</NavLink>
      <NavLink to="/practicas">Prácticas y TFG</NavLink>
      <NavLink to="/mas">Más</NavLink>
      <span className="ml-auto hidden px-3.5 text-sobre-verde-2 pc:block">{fechaLarga(ahora)}</span>
      <NavLink to="/anadir" className="boton coral ml-auto min-h-11! rounded-[14px]! px-5.5! pc:ml-0">Añadir</NavLink>
    </nav>
  )
}

interface Props { titulo: ReactNode; nombre: string; subtitulo?: ReactNode; cabecera?: ReactNode; menu?: boolean; /** Sin menú inferior en móvil, como en los formularios. */ enfocada?: boolean; className?: string; children: ReactNode }

export function Pantalla({ titulo, nombre, subtitulo, cabecera, menu = true, enfocada = false, className = '', children }: Props) {
  useEffect(() => { document.title = `${nombre} · Agenda` }, [nombre])
  return (
    <div className={`pantalla ${menu ? '' : 'sin-menu'} ${enfocada ? 'enfocada' : ''} ${className}`}>
      <header className="cabecera">
        <Conexion />
        {menu && <MenuSuperior />}
        <h1 className="titulo">{titulo}</h1>
        {subtitulo && <p className="m-0 mt-1 text-sobre-verde-2">{subtitulo}</p>}
        {cabecera}
      </header>
      <main className="contenido hoja">{children}</main>
      {menu && !enfocada && <MenuInferior />}
    </div>
  )
}
