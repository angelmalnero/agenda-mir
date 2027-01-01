import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { useAspecto } from './datos/aspecto'
import type { Permisos } from './datos/auth'
import { abrirCola, useDatos } from './datos/cola'
import { useInicio } from './datos/consultas'
import { useSesion } from './datos/sesion'
import { editarPanel, Hoy } from './pantallas/Hoy'
import { Avisos } from './ui/Avisos'
import { Celebra } from './ui/Celebra'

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
const mir = () => import('./pantallas/Mir'), simulacros = () => import('./pantallas/Simulacros'), test = () => import('./pantallas/Test')
const Mir = lazy(() => mir().then((m) => ({ default: m.Mir })))
const Asignaturas = lazy(() => mir().then((m) => ({ default: m.Asignaturas })))
const VerAsignatura = lazy(() => mir().then((m) => ({ default: m.VerAsignatura })))
const Vueltas = lazy(() => mir().then((m) => ({ default: m.Vueltas })))
const ApuntarTest = lazy(() => test().then((m) => ({ default: m.ApuntarTest })))
const Simulacros = lazy(() => simulacros().then((m) => ({ default: m.Simulacros })))
const VerSimulacro = lazy(() => simulacros().then((m) => ({ default: m.VerSimulacro })))
const Errores = lazy(() => import('./pantallas/Errores').then((m) => ({ default: m.Errores })))
const Importar = lazy(() => import('./pantallas/Importar').then((m) => ({ default: m.Importar })))
const Practicas = lazy(() => import('./pantallas/Practicas').then((m) => ({ default: m.Practicas })))
const Vida = lazy(() => import('./pantallas/Vida').then((m) => ({ default: m.Vida })))
const Guardadas = lazy(() => import('./pantallas/Vida').then((m) => ({ default: m.Guardadas })))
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
  useEffect(() => { const t = setTimeout(() => { void agenda(); void formulario(); void noLlego(); void concentracion(); void mir(); void test(); void editarPanel() }, 1200); return () => clearTimeout(t) }, [])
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
      <Route path="/mir" element={<Mir />} />
      <Route path="/mir/asignaturas" element={<Asignaturas />} />
      <Route path="/mir/asignatura/:id" element={<VerAsignatura />} />
      <Route path="/mir/vueltas" element={<Vueltas />} />
      <Route path="/mir/test" element={<ApuntarTest />} />
      <Route path="/mir/simulacros" element={<Simulacros />} />
      <Route path="/mir/simulacro/:id" element={<VerSimulacro />} />
      <Route path="/mir/errores" element={<Errores />} />
      <Route path="/mir/importar" element={<Importar />} />
      <Route path="/practicas" element={<Practicas />} />
      <Route path="/vida" element={<Vida />} />
      <Route path="/guardadas" element={<Guardadas />} />
      <Route path="/mas" element={<Mas />} />
      <Route path="/seguridad" element={<Seguridad />} />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    <Celebra />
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
