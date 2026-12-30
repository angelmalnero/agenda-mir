import { GoTrueClient, type Session } from '@supabase/auth-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

/** Solo se usa para entrar y salir. Los datos siempre pasan por la API. */
export const auth = new GoTrueClient({
  url: `${url}/auth/v1`, headers: { apikey: clave }, storageKey: 'sesion',
  autoRefreshToken: true, persistSession: true, detectSessionInUrl: false,
})

export interface Permisos { id: string; rol: 'usuaria' | 'admin' | null; aal2: boolean; pideFactor: boolean; temporal: boolean }

/** Lee el contenido del token. Solo decide qué pantalla enseñar: quien manda es el servidor. */
export function permisosDe(s: Session): Permisos {
  const b = s.access_token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')
  const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), (x) => x.charCodeAt(0)))) as {
    sub: string; aal?: string; app_metadata?: { rol?: string; contrasena_temporal?: boolean; segundo_factor?: boolean }
  }
  const m = c.app_metadata ?? {}
  return {
    id: c.sub, rol: m.rol === 'admin' || m.rol === 'usuaria' ? m.rol : null,
    aal2: c.aal === 'aal2', pideFactor: m.segundo_factor === true, temporal: m.contrasena_temporal === true,
  }
}
