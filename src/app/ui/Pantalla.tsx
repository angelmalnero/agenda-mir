import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { fechaLarga } from '../../compartido/tiempo'
import { useAjustes } from '../datos/aspecto'
import { Conexion } from './Conexion'
import { useAhora } from './useAhora'

const Mas = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
)

function MenuInferior() {
  const { ocultas } = useAjustes()
  return (
    <nav aria-label="Principal" className="barra-inferior">
      <NavLink to="/" end>Hoy</NavLink>
      <NavLink to="/agenda">Agenda</NavLink>
      <NavLink to="/anadir" aria-label="Añadir" className="coral -mt-5.5 grid size-13.5 place-items-center rounded-[17px]"><Mas /></NavLink>
      {!ocultas.includes('mir') ? <NavLink to="/mir">MIR</NavLink> : !ocultas.includes('practicas') ? <NavLink to="/practicas">TFG</NavLink> : <NavLink to="/vida">Mi día</NavLink>}
      <NavLink to="/mas">Más</NavLink>
    </nav>
  )
}

function MenuSuperior() {
  const { ocultas } = useAjustes(), { pathname, search } = useLocation()
  const ahora = useAhora()
  return (
    <nav aria-label="Principal" className="barra-superior">
      <NavLink to="/" end>Hoy</NavLink>
      <NavLink to="/agenda">Agenda</NavLink>
      {!ocultas.includes('mir') && <NavLink to="/mir">MIR</NavLink>}
      {!ocultas.includes('practicas') && <NavLink to="/practicas">Prácticas y TFG</NavLink>}
      <NavLink to="/mas">Más</NavLink>
      <span className="ml-auto hidden px-3.5 text-sobre-verde-2 pc:block">{fechaLarga(ahora)}</span>
      {pathname === '/' && <Link to={search ? '/' : '/?editar=1'} replace={!!search} className="contorno ml-auto pc:ml-0">{search ? 'Editando' : 'Editar panel'}</Link>}
      <NavLink to="/anadir" className={`boton coral min-h-11! rounded-[14px]! px-5.5! ${pathname === '/' ? '' : 'ml-auto pc:ml-0'}`}>Añadir</NavLink>
    </nav>
  )
}

interface Props { titulo: ReactNode; nombre: string; subtitulo?: ReactNode; cabecera?: ReactNode; /** Foto de fondo de la cabecera. */ foto?: string | null; menu?: boolean; /** Sin menú inferior en móvil, como en los formularios. */ enfocada?: boolean; className?: string; children: ReactNode }

export function Pantalla({ titulo, nombre, subtitulo, cabecera, foto, menu = true, enfocada = false, className = '', children }: Props) {
  useEffect(() => { document.title = `${nombre} · Agenda` }, [nombre])
  return (
    <div className={`pantalla ${menu ? '' : 'sin-menu'} ${enfocada ? 'enfocada' : ''} ${className}`}>
      <header className="cabecera">
        {foto && <div aria-hidden="true" className="portada" style={{ backgroundImage: `url(${foto})` }} />}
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
