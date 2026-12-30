import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { useAspecto } from './datos/aspecto'
import type { Permisos } from './datos/auth'
import { useSesion } from './datos/sesion'
import { Hoy } from './pantallas/Hoy'
import { Pendiente } from './pantallas/Pendiente'

const Entrar = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.Entrar })))
const PonerContrasena = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.PonerContrasena })))
const PedirFactor = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.PedirFactor })))
const SinRol = lazy(() => import('./pantallas/Acceso').then((m) => ({ default: m.SinRol })))
const Mas = lazy(() => import('./pantallas/Mas').then((m) => ({ default: m.Mas })))
const Seguridad = lazy(() => import('./pantallas/Seguridad').then((m) => ({ default: m.Seguridad })))
const Privacidad = lazy(() => import('./pantallas/Privacidad').then((m) => ({ default: m.Privacidad })))
const Admin = lazy(() => import('./pantallas/Admin').then((m) => ({ default: m.Admin })))

function Agenda({ permisos }: { permisos: Permisos }) {
  useAspecto(permisos.id)
  return (
    <Routes>
      <Route path="/" element={<Hoy />} />
      <Route path="/agenda" element={<Pendiente nombre="Agenda" texto="Aquí verás el día, la semana y el mes. Llega en la siguiente entrega." />} />
      <Route path="/anadir" element={<Pendiente nombre="Añadir" texto="Podrás escribir «café con Marta el jueves 19:45» y se apuntará solo. Llega con la agenda." />} />
      <Route path="/mir" element={<Pendiente nombre="MIR" texto="Aquí irán tus vueltas, tests y simulacros." />} />
      <Route path="/practicas" element={<Pendiente nombre="Prácticas y TFG" texto="Aquí irán tus rotaciones y los hitos del TFG." />} />
      <Route path="/mas" element={<Mas />} />
      <Route path="/seguridad" element={<Seguridad />} />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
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
