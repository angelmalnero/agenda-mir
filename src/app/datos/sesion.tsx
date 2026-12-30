import type { Session } from '@supabase/auth-js'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { auth, permisosDe, type Permisos } from './auth'
import { borrarDatosLocales } from './consultas'

type Valor = { estado: 'cargando' } | { estado: 'fuera' } | { estado: 'dentro'; permisos: Permisos; email: string }
const Contexto = createContext<Valor>({ estado: 'cargando' })

/** Sin red el token no se puede renovar, pero la sesión sigue guardada: se entra con lo que hay en el dispositivo. */
function guardada(): Session | null {
  try { return JSON.parse(localStorage.getItem('sesion') ?? 'null') as Session | null } catch { return null }
}
const comoValor = (s: Session | null): Valor =>
  s?.access_token ? { estado: 'dentro', permisos: permisosDe(s), email: s.user?.email ?? '' } : { estado: 'fuera' }

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [valor, poner] = useState<Valor>({ estado: 'cargando' })
  useEffect(() => {
    const { data } = auth.onAuthStateChange((evento, sesion) => {
      if (evento === 'SIGNED_OUT') void borrarDatosLocales()
      poner(comoValor(sesion ?? (evento === 'SIGNED_OUT' ? null : guardada())))
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return <Contexto value={valor}>{children}</Contexto>
}
export const useSesion = () => use(Contexto)
export function usePermisos(): Permisos & { email: string } {
  const v = use(Contexto)
  if (v.estado !== 'dentro') throw new Error('Hace falta sesión')
  return { ...v.permisos, email: v.email }
}
