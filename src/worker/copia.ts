import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { avisoCopia } from '../compartido/esquemas'
import type { Entorno } from './entorno'

/**
 * Aviso de que ha salido una copia. No usa la clave secreta: la base de datos comprueba la del aviso
 * y solo deja anotar el tamaño.
 */
export const copia = new Hono<Entorno>().post('/', zValidator('json', avisoCopia), async (c) => {
  const clave = /^Bearer ([\w-]{40,100})$/.exec(c.req.header('Authorization') ?? '')?.[1]
  if (!clave) return c.json({ error: 'sin_permiso' }, 401)
  if (!(await c.env.LIMITE_ADMIN.limit({ key: 'copia' })).success) return c.json({ error: 'demasiadas_peticiones' }, 429)
  const r = await fetch(`${c.env.SUPABASE_URL}/rest/v1/copias`, {
    method: 'POST',
    headers: { apikey: c.env.SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal', 'x-copia': clave },
    body: JSON.stringify({ bytes: c.req.valid('json').bytes }),
  })
  return r.ok ? c.body(null, 204) : c.json({ error: 'sin_permiso' }, 401)
})
