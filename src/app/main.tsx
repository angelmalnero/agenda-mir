import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { CADUCA, cliente, persistencia } from './datos/consultas'
import { ProveedorSesion } from './datos/sesion'
import './estilos/base.css'
import { VersionNueva } from './ui/VersionNueva'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={cliente} persistOptions={{
      persister: persistencia, maxAge: CADUCA, buster: '4',
      dehydrateOptions: { // También lo que falló al refrescar: sin red, lo de antes sigue valiendo.
      shouldDehydrateQuery: (q) => q.state.data !== undefined && !q.meta?.noGuardar, shouldDehydrateMutation: () => false },
    }}>
      <ProveedorSesion><App /><VersionNueva /></ProveedorSesion>
    </PersistQueryClientProvider>
  </StrictMode>,
)
