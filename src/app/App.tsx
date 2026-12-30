import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { useAspecto } from './datos/aspecto'
import type { Permisos } from './datos/auth'
import { abrirCola, useDatos } from './datos/cola'
import { useInicio } from './datos/consultas'
import { useSesion } from './datos/sesion'
import { Hoy } from './pantallas/Hoy'
import { Pendiente } from './pantallas/Pendiente'
import { Avisos } from './ui/Avisos'

const Entrar = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.Entrar })))
const PonerContrasena = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.PonerContrasena })))
const PedirFactor = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.PedirFactor })))
const SinRol = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.SinRol })))
// Las tres pantallas de cada día se piden en cuanto Hoy está a la vista, para que abran al instante.
const agenda = () => import('./pantallas/Agenda'), formulario = () => import('./pantallas/Formulario'), noLlego = () => import('./pantallas/NoLlego')
const semana = () => import('./pantallas/Semana')
const concentracion = () => import('./pantallas/Concentracion')
const Concentracion = lazy(() => concentracion().then((m) => ({ default: m.Concentracion })))
const Tour = lazy(() => import('./pantallas/Tour').then((m) => ({ default: m.Tour })))
const Bienvenida = lazy(() => import('./pantallas/Bienvenida').then((m) => ({ default: m.Bienvenida })))
const Datos = lazy(() => import('./pantallas/Datos').then((m) => ({ default: m.Datos })))
const Estudio = lazy(() => import('./pantallas/Estudio').then((m) => ({ default: m.Estudio })))
const VerAgenda = lazy(() => agenda().then((m) => ({ default: m.Agenda })))
const Anadir = lazy(() => formulario().then((m) => ({ default: m.Anadir })))
const Editar = lazy(() => formulario().then((m) => ({ default: m.Editar })))
const NoLlego = lazy(() => noLlego().then((m) => ({ default: m.NoLlego })))
const Horario = lazy(() => semana().then((m) => ({ default: m.Horario })))
const Categorias = lazy(() => semana().then((m) => ({ default: m.Categorias })))
const Pausas = lazy(() => semana().then((m) => ({ default: m.Pausas })))
const Plantillas = lazy(() => semana().then((m) => ({ default: m.Plantillas })))
const Mas = lazy(() => import('./pantallas/Mas').then((m) => ({ default: m.Mas })))
const Seguridad = lazy(() => import('./pantallas/Seguridad').then((m) => ({ default: m.Seguridad })))
const Privacidad = lazy(() => import('./pantallas/Privacidad').then((m) => ({ default: m.Privacidad })))
const Admin = lazy(() => import('./pantallas/Admin').then((m) => ({ default: m.Admin })))

/** La primera vez, el tour y después la configuración. Se guarda en su cuenta: no se repite en cada dispositivo. */
function Portada() {
  const p = useDatos()?.perfil
  return p && !p.tour_visto_en ? <Navigate to="/tour" replace /> : p && !p.bienvenida_en ? <Navigate to="/bienvenida" replace /> : <Hoy />
}

function Agenda({ permisos }: { permisos: Permisos }) {
  useEffect(() => abrirCola(permisos.id), [permisos.id])
  useInicio(permisos.id)
  useAspecto()
  useEffect(() => { const t = setTimeout(() => { void agenda(); void formulario(); void noLlego(); void concentracion() }, 1200); return () => clearTimeout(t) }, [])
  return (<>
    <Routes>
      <Route path="/" element={<Portada />} />
      <Route path="/datos" element={<Datos />} />
      <Route path="/tour" element={<Tour />} />
      <Route path="/bienvenida" element={<Bienvenida />} />
      <Route path="/agenda" element={<VerAgenda />} />
      <Route path="/anadir" element={<Anadir />} />
      <Route path="/evento/:id/:fecha" element={<Editar />} />
      <Route path="/no-llego" element={<NoLlego />} />
      <Route path="/concentracion" element={<Concentracion />} />
      <Route path="/estudio" element={<Estudio />} />
      <Route path="/horario" element={<Horario />} />
      <Route path="/categorias" element={<Categorias />} />
      <Route path="/pausas" element={<Pausas />} />
      <Route path="/plantillas" element={<Plantillas />} />
      <Route path="/mir" element={<Pendiente nombre="MIR" texto="Aquí irán tus vueltas, tests y simulacros." />} />
      <Route path="/practicas" element={<Pendiente nombre="Prácticas y TFG" texto="Aquí irán tus rotaciones y los hitos del TFG." />} />
      <Route path="/mas" element={<Mas />} />
      <Route path="/seguridad" element={<Seguridad />} />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <Avisos />
  </>)
}

function Puerta() {
  const s = useSesion()
  if (s.estado === 'cargando') return null
  if (s.estado === 'fuera') return <Entrar />
  const p = s.permisos
  if (!p.rol) return <SinRol />
  if ((p.rol === 'admin' || p.pideFactor) && !p.aal2) return <PedirFactor permisos={p} />
  if (p.temporal) return <PonerContrasena />
  return p.rol === 'admin' ? <Admin /> : <Agenda permisos={p} />
}

export const App = () => (
  <BrowserRouter><Suspense fallback={<div className="verde min-h-dvh" />}><Puerta /></Suspense></BrowserRouter>
)
