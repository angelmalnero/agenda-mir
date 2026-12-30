import type { Fetcher, RateLimit } from '@cloudflare/workers-types'
import type { Sesion } from './sesion'

export interface Entorno {
  Bindings: {
    ASSETS: Fetcher
    LIMITE_API: RateLimit
    LIMITE_ADMIN: RateLimit
    SUPABASE_URL: string
    SUPABASE_PUBLISHABLE_KEY: string
    SUPABASE_SECRET_KEY: string
  }
  Variables: { sesion: Sesion }
}
