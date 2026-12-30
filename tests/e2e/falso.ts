import type { Page } from '@playwright/test'
import { AJUSTES_INICIALES, PERFIL_INICIAL, type Ajustes, type Cuenta } from '../../src/compartido/valores'

// Supabase Auth y la API de mentira, para probar la interfaz sin servidor. Los permisos de verdad se prueban aparte.
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
export interface Meta { rol?: string; contrasena_temporal?: boolean; segundo_factor?: boolean }
export const ID = '00000000-0000-4000-8000-000000000001'

export function sesion(meta: Meta, aal = 'aal1', email = 'clara@demo.test') {
  const exp = Math.floor(Date.now() / 1000) + 900
  return {
    access_token: `${b64({ alg: 'ES256' })}.${b64({ sub: ID, aal, exp, app_metadata: meta })}.firma`, token_type: 'bearer', expires_in: 900, expires_at: exp, refresh_token: 'r',
    user: { id: ID, email, app_metadata: meta, user_metadata: {}, aud: 'authenticated', created_at: '2027-01-01T00:00:00Z', factors: meta.segundo_factor ? [{ id: 'f1', factor_type: 'totp', status: 'verified', created_at: '', updated_at: '' }] : [] },
  }
}

export async function montar(p: Page, o: { dentro?: ReturnType<typeof sesion>; ajustes?: Partial<Ajustes>; hora?: string; relojReal?: boolean } = {}) {
  const problemas: string[] = []
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problemas.push(m.text()) })
  p.on('pageerror', (e) => problemas.push(e.message))
  if (!o.relojReal) await p.clock.install({ time: new Date(o.hora ?? '2027-01-13T15:20:00Z') })
  let ajustes: Ajustes = { ...AJUSTES_INICIALES, ...o.ajustes }
  const estado = { problemas, contrasena: '', cambios: 0, fallar: false, cuentas: [
    { id: ID, email: 'admin@demo.test', rol: 'admin', activa: true, temporal: false, ultima_entrada: null },
    { id: '00000000-0000-4000-8000-000000000002', email: 'clara@demo.test', rol: 'usuaria', activa: true, temporal: false, ultima_entrada: '2027-01-13T06:30:00Z' },
  ] as Cuenta[] }
  let actual = o.dentro
  if (actual) {
    if (!o.relojReal) actual.expires_at = Math.floor(Date.parse(o.hora ?? '2027-01-13T15:20:00Z') / 1000) + 900
    await p.addInitScript((s) => { if (!sessionStorage.getItem('puesta')) { localStorage.setItem('sesion', s); sessionStorage.setItem('puesta', '1') } }, JSON.stringify(actual))
  }
  await p.route('http://127.0.0.1:54321/auth/v1/**', async (r) => {
    const u = new URL(r.request().url()), m = r.request().method()
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }
    const dar = (json: unknown, status = 200) => r.fulfill({ status, headers: cors, json })
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (u.pathname.endsWith('/token') && u.searchParams.get('grant_type') === 'password') {
      const c = r.request().postDataJSON() as { password: string }
      if (c.password === 'temporal-de-prueba') actual = sesion({ rol: 'usuaria', contrasena_temporal: true })
      else if (c.password === 'buena-de-prueba') actual = sesion({ rol: 'usuaria' })
      else return dar({ code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
      return dar(actual)
    }
    if (u.pathname.endsWith('/token')) return dar(actual)
    if (u.pathname.endsWith('/user') && m === 'PUT') { estado.contrasena = (r.request().postDataJSON() as { password: string }).password; actual = sesion({ rol: 'usuaria' }); return dar(actual.user) }
    if (u.pathname.endsWith('/user')) return dar(actual?.user ?? {}, actual ? 200 : 401)
    if (u.pathname.endsWith('/factors')) return dar({ id: 'f1', type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h4v4H0zM5 5h4v4H5z"/></svg>', secret: 'CLAVEFALSA', uri: 'otpauth://x' } })
    if (u.pathname.endsWith('/logout')) return r.fulfill({ status: 204, headers: cors })
    return dar({}, 404)
  })
  await p.route('**/api/**', async (r) => {
    const ruta = new URL(r.request().url()).pathname, m = r.request().method()
    if (ruta === '/api/inicio') return r.fulfill({ json: { perfil: PERFIL_INICIAL, ajustes } })
    if (ruta === '/api/ajustes') {
      estado.cambios++
      if (estado.fallar) return r.fulfill({ status: 500, json: { error: 'fallo' } })
      ajustes = { ...ajustes, ...(r.request().postDataJSON() as Partial<Ajustes>) }
      return r.fulfill({ json: ajustes })
    }
    if (ruta === '/api/admin/cuentas' && m === 'GET') return r.fulfill({ json: estado.cuentas })
    if (ruta.endsWith('/desactivar')) { estado.cuentas[1]!.activa = false; return r.fulfill({ status: 204 }) }
    if (m === 'POST') return r.fulfill({ status: 201, json: { id: ID, contrasena: 'abcd-efgh-jkmn-pqrs-tuvw' } })
    return r.fulfill({ status: 404, json: { error: 'no_existe' } })
  })
  return estado
}

export const foto = (p: Page, nombre: string) => p.screenshot({ path: `capturas/${test_nombre(p)}-${nombre}.png`, animations: 'disabled' })
const test_nombre = (p: Page) => { const v = p.viewportSize()!; return `${v.width}x${v.height}` }
