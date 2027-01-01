import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { createMiddleware } from 'hono/factory'
import { idCuenta, nuevaCuenta, nuevoMensaje } from '../compartido/esquemas'
import type { ContrasenaTemporal, Cuenta, MensajeAdmin } from '../compartido/valores'
import { bdDe, ErrorBd, sinError } from './bd'
import { contrasenaTemporal } from './contrasena'
import type { Entorno } from './entorno'
import { conSesion } from './sesion'

type Env = Entorno['Bindings']
interface UsuarioAuth {
  id: string; email?: string; banned_until?: string | null; last_sign_in_at?: string | null
  app_metadata?: { rol?: string; contrasena_temporal?: boolean }
}

/** Único lugar donde se usa la clave secreta, y siempre después de `conSesion('admin')` y `sesionViva`. */
async function conSecreto<T>(env: Env, metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`${env.SUPABASE_URL}${ruta}`, {
    method: metodo,
    headers: { apikey: env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json' },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  })
  if (!r.ok) {
    const e = (await r.json().catch(() => ({}))) as { error_code?: string }
    throw new ErrorBd(e.error_code ?? String(r.status))
  }
  const texto = await r.text()
  return (texto ? JSON.parse(texto) : null) as T
}

/** Lo que toca cuentas se comprueba en vivo: una sesión cerrada o desactivada no vale aunque su token no haya caducado. */
const sesionViva = createMiddleware<Entorno>(async (c, next) => {
  const r = await fetch(`${c.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: c.env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${c.get('sesion').token}` },
  })
  if (!r.ok) return c.json({ error: 'sin_sesion' }, 401)
  const u = (await r.json()) as UsuarioAuth
  if (u.id !== c.get('sesion').id || u.app_metadata?.rol !== 'admin') return c.json({ error: 'sin_permiso' }, 403)
  await next()
})

const activa = (u: UsuarioAuth) => !u.banned_until || Date.parse(u.banned_until) < Date.now()
const comoCuenta = (u: UsuarioAuth): Cuenta => ({
  id: u.id, email: u.email ?? '', rol: u.app_metadata?.rol ?? 'sin rol', activa: activa(u),
  temporal: u.app_metadata?.contrasena_temporal === true, ultima_entrada: u.last_sign_in_at ?? null,
})
const anotar = (env: Env, admin: string, accion: string, cuenta: string) =>
  conSecreto(env, 'POST', '/rest/v1/registro_admin', { admin_id: admin, accion, cuenta_id: cuenta })

/** La cuenta sobre la que se actúa: nunca la propia ni la de otra persona administradora. */
async function objetivo(env: Env, admin: string, id: string): Promise<UsuarioAuth | null> {
  if (id === admin) return null
  const u = await conSecreto<UsuarioAuth>(env, 'GET', `/auth/v1/admin/users/${id}`)
  return u.app_metadata?.rol === 'usuaria' ? u : null
}

const COLUMNAS = 'id, para, texto, cuando, fecha, hora, vuelta, abierto_en'
/** Solo si está abierto o no, nunca cuándo lo abrió. */
const comoMensaje = ({ abierto_en, hora, ...m }: Omit<MensajeAdmin, 'abierto'> & { abierto_en: string | null }): MensajeAdmin => ({ ...m, hora: hora && hora.slice(0, 5), abierto: abierto_en !== null })

export const admin = new Hono<Entorno>()
  .use(conSesion('admin'), sesionViva)
  .get('/cuentas', async (c) => {
    const { users } = await conSecreto<{ users: UsuarioAuth[] }>(c.env, 'GET', '/auth/v1/admin/users?per_page=50')
    return c.json(users.map(comoCuenta))
  })
  .get('/copia', async (c) => {
    const r = sinError(await bdDe(c.env, c.get('sesion').token).from('copias').select('creado_en').order('id', { ascending: false }).limit(1))
    return c.json({ ultima: (r as { creado_en: string }[])[0]?.creado_en ?? null })
  })
  // Los mensajes van con su propia sesión: manda RLS, que tampoco deja tocar los que ya se han abierto.
  .get('/mensajes', async (c) => {
    const r = sinError(await bdDe(c.env, c.get('sesion').token).from('mensajes').select(COLUMNAS).order('creado_en', { ascending: false }).limit(200))
    return c.json((r as unknown as Parameters<typeof comoMensaje>[0][]).map(comoMensaje))
  })
  .post('/mensajes', zValidator('json', nuevoMensaje), async (c) => {
    const v = c.req.valid('json')
    if (!(await objetivo(c.env, c.get('sesion').id, v.para))) return c.json({ error: 'sin_permiso' }, 403)
    sinError(await bdDe(c.env, c.get('sesion').token).from('mensajes').insert(v))
    await anotar(c.env, c.get('sesion').id, 'guardar_mensaje', v.para)
    return c.body(null, 201)
  })
  .put('/mensajes/:id', zValidator('param', idCuenta), zValidator('json', nuevoMensaje), async (c) => {
    const { para, ...v } = c.req.valid('json')
    const r = sinError(await bdDe(c.env, c.get('sesion').token).from('mensajes').update(v).eq('id', c.req.valid('param').id).select('id')) as unknown[]
    if (!r.length) return c.json({ error: 'ya_abierto' }, 409)
    await anotar(c.env, c.get('sesion').id, 'guardar_mensaje', para)
    return c.body(null, 204)
  })
  .delete('/mensajes/:id', zValidator('param', idCuenta), async (c) => {
    const r = sinError(await bdDe(c.env, c.get('sesion').token).from('mensajes').delete().eq('id', c.req.valid('param').id).select('para')) as { para: string }[]
    if (!r[0]) return c.json({ error: 'ya_abierto' }, 409)
    await anotar(c.env, c.get('sesion').id, 'borrar_mensaje', r[0].para)
    return c.body(null, 204)
  })
  .post('/cuentas', zValidator('json', nuevaCuenta), async (c) => {
    const contrasena = contrasenaTemporal()
    try {
      const u = await conSecreto<UsuarioAuth>(c.env, 'POST', '/auth/v1/admin/users', {
        email: c.req.valid('json').email, password: contrasena, email_confirm: true,
        app_metadata: { rol: 'usuaria', contrasena_temporal: true },
      })
      await anotar(c.env, c.get('sesion').id, 'crear_cuenta', u.id)
      return c.json<ContrasenaTemporal>({ id: u.id, contrasena }, 201)
    } catch (e) {
      if (e instanceof ErrorBd && e.codigo === 'email_exists') return c.json({ error: 'email_repetido' }, 409)
      throw e
    }
  })
  .post('/cuentas/:id/contrasena', zValidator('param', idCuenta), async (c) => {
    const { id } = c.req.valid('param')
    if (!(await objetivo(c.env, c.get('sesion').id, id))) return c.json({ error: 'sin_permiso' }, 403)
    const contrasena = contrasenaTemporal()
    // Orden importante: el cambio de contraseña quita la marca, así que se marca después.
    await conSecreto(c.env, 'PUT', `/auth/v1/admin/users/${id}`, { password: contrasena })
    await conSecreto(c.env, 'PUT', `/auth/v1/admin/users/${id}`, { app_metadata: { contrasena_temporal: true } })
    await conSecreto(c.env, 'POST', '/rest/v1/rpc/cerrar_sesiones', { cuenta: id })
    await anotar(c.env, c.get('sesion').id, 'contrasena_temporal', id)
    return c.json<ContrasenaTemporal>({ id, contrasena })
  })
  .post('/cuentas/:id/:accion{activar|desactivar}', async (c) => {
    const { id, accion } = c.req.param()
    if (!idCuenta.safeParse({ id }).success || !(await objetivo(c.env, c.get('sesion').id, id))) return c.json({ error: 'sin_permiso' }, 403)
    const apagar = accion === 'desactivar'
    await conSecreto(c.env, 'PUT', `/auth/v1/admin/users/${id}`, { ban_duration: apagar ? '876000h' : 'none' })
    if (apagar) await conSecreto(c.env, 'POST', '/rest/v1/rpc/cerrar_sesiones', { cuenta: id })
    await anotar(c.env, c.get('sesion').id, apagar ? 'desactivar_cuenta' : 'activar_cuenta', id)
    return c.body(null, 204)
  })
