import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { CADUCA, cliente, persistencia } from './datos/consultas'
import { ProveedorSesion } from './datos/sesion'
import './estilos/base.css'
import { Conexion } from './ui/Conexion'
import { VersionNueva } from './ui/VersionNueva'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={cliente} persistOptions={{
      persister: persistencia, maxAge: CADUCA, buster: '1',
      dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && !q.meta?.noGuardar, shouldDehydrateMutation: () => false },
    }}>
      <ProveedorSesion><App /><Conexion /><VersionNueva /></ProveedorSesion>
    </PersistQueryClientProvider>
  </StrictMode>,
)
