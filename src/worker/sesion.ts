import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose'
import { createMiddleware } from 'hono/factory'
import type { Entorno } from './entorno'

export interface Sesion { id: string; token: string; rol: 'usuaria' | 'admin' }

interface Contenido extends JWTPayload {
  aal?: string
  app_metadata?: { rol?: unknown; contrasena_temporal?: unknown; segundo_factor?: unknown }
}

const claves = new Map<string, JWTVerifyGetKey>()
function clavesDe(url: string): JWTVerifyGetKey {
  let c = claves.get(url)
  if (!c) claves.set(url, (c = createRemoteJWKSet(new URL(`${url}/auth/v1/.well-known/jwks.json`))))
  return c
}

export type Motivo = 'sin_sesion' | 'cambia_contrasena' | 'segundo_factor' | 'sin_permiso'
export type Resultado = { ok: true; sesion: Sesion } | { ok: false; estado: 401 | 403; motivo: Motivo }

/** Decide qué puede hacer una sesión ya firmada. Las mismas reglas están en RLS: esto solo responde antes. */
export function valorar(c: Contenido, token: string): Resultado {
  const m = c.app_metadata ?? {}
  if (!c.sub) return { ok: false, estado: 401, motivo: 'sin_sesion' }
  if (m.rol !== 'usuaria' && m.rol !== 'admin') return { ok: false, estado: 403, motivo: 'sin_permiso' }
  if ((m.rol === 'admin' || m.segundo_factor === true) && c.aal !== 'aal2') return { ok: false, estado: 403, motivo: 'segundo_factor' }
  if (m.contrasena_temporal === true) return { ok: false, estado: 403, motivo: 'cambia_contrasena' }
  return { ok: true, sesion: { id: c.sub, token, rol: m.rol } }
}

export async function comprobar(url: string, cabecera: string | undefined, llaves = clavesDe(url)): Promise<Resultado> {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(cabecera ?? '')?.[1]
  if (!token) return { ok: false, estado: 401, motivo: 'sin_sesion' }
  try {
    const { payload } = await jwtVerify<Contenido>(token, llaves, {
      issuer: `${url}/auth/v1`, audience: 'authenticated', algorithms: ['ES256', 'RS256'],
    })
    return valorar(payload, token)
  } catch {
    return { ok: false, estado: 401, motivo: 'sin_sesion' }
  }
}

export const conSesion = (rol: Sesion['rol']) =>
  createMiddleware<Entorno>(async (c, next) => {
    const r = await comprobar(c.env.SUPABASE_URL, c.req.header('Authorization'))
    if (!r.ok) return c.json({ error: r.motivo }, r.estado)
    if (r.sesion.rol !== rol) return c.json({ error: 'sin_permiso' }, 403)
    const limite = rol === 'admin' ? c.env.LIMITE_ADMIN : c.env.LIMITE_API
    if (!(await limite.limit({ key: r.sesion.id })).success) return c.json({ error: 'demasiadas_peticiones' }, 429)
    c.set('sesion', r.sesion)
    await next()
  })
