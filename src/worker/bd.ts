import { PostgrestClient } from '@supabase/postgrest-js'
import type { Entorno } from './entorno'

/** Base de datos con la sesión de quien hace la petición: manda RLS. */
export const bdDe = (env: Entorno['Bindings'], token: string) =>
  new PostgrestClient(`${env.SUPABASE_URL}/rest/v1`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
  })

export class ErrorBd extends Error {
  constructor(readonly codigo: string) { super('bd') }
}
export function sinError<T>(r: { data: T; error: { code?: string } | null }): T {
  if (r.error) throw new ErrorBd(r.error.code ?? 'red')
  return r.data
}
