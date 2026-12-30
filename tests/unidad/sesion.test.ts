import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import app from '../../src/worker/index'
import { contrasenaTemporal } from '../../src/worker/contrasena'
import { comprobar, valorar } from '../../src/worker/sesion'

const URL_SB = 'https://proyecto.test'
let firma: (c: object, o?: { iss?: string; aud?: string; exp?: string; ajena?: boolean }) => Promise<string>
let llaves: ReturnType<typeof createLocalJWKSet>

beforeAll(async () => {
  const buena = await generateKeyPair('ES256'), mala = await generateKeyPair('ES256')
  llaves = createLocalJWKSet({ keys: [{ ...(await exportJWK(buena.publicKey)), alg: 'ES256', kid: 'a' }] })
  firma = (c, o = {}) => new SignJWT({ ...c }).setProtectedHeader({ alg: 'ES256', kid: 'a' }).setSubject('u1')
    .setIssuer(o.iss ?? `${URL_SB}/auth/v1`).setAudience(o.aud ?? 'authenticated').setIssuedAt().setExpirationTime(o.exp ?? '5m')
    .sign(o.ajena ? mala.privateKey : buena.privateKey)
})
const ver = async (t: string) => comprobar(URL_SB, `Bearer ${t}`, llaves)
const U = { app_metadata: { rol: 'usuaria' } }

describe('firma de la sesión', () => {
  it('acepta una sesión válida', async () => expect(await ver(await firma(U))).toMatchObject({ ok: true, sesion: { id: 'u1', rol: 'usuaria' } }))
  it.each([['otra clave', { ajena: true }], ['otro emisor', { iss: 'https://otro.test/auth/v1' }], ['otra audiencia', { aud: 'anon' }], ['caducada', { exp: '-1m' }]])(
    'rechaza %s', async (_n, o) => expect(await ver(await firma(U, o))).toMatchObject({ ok: false, estado: 401 }))
  it('rechaza un token sin firma', async () => {
    const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '')
    expect(await ver(`${b({ alg: 'none' })}.${b({ sub: 'u1', ...U })}.x`)).toMatchObject({ estado: 401 })
  })
})

describe('qué puede hacer cada sesión', () => {
  it.each([
    ['sin rol', { sub: 'a' }, 'sin_permiso'],
    ['rol en user_metadata', { sub: 'a', user_metadata: { rol: 'admin' } }, 'sin_permiso'],
    ['admin sin segundo factor', { sub: 'a', aal: 'aal1', app_metadata: { rol: 'admin' } }, 'segundo_factor'],
    ['usuaria con segundo factor activado y aal1', { sub: 'a', aal: 'aal1', app_metadata: { rol: 'usuaria', segundo_factor: true } }, 'segundo_factor'],
    ['contraseña temporal', { sub: 'a', app_metadata: { rol: 'usuaria', contrasena_temporal: true } }, 'cambia_contrasena'],
  ])('%s', (_n, c, motivo) => expect(valorar(c, 't')).toMatchObject({ ok: false, motivo }))
})

describe('la API sin sesión', () => {
  const env = { SUPABASE_URL: URL_SB } as never
  it.each([['GET', '/api/inicio'], ['PATCH', '/api/ajustes'], ['PATCH', '/api/perfil'], ['GET', '/api/admin/cuentas'], ['POST', '/api/admin/cuentas']])(
    '%s %s devuelve 401', async (method, ruta) => {
      const r = await app.request(ruta, { method }, env)
      expect(r.status).toBe(401)
      expect(r.headers.get('Access-Control-Allow-Origin')).toBeNull()
      expect(r.headers.get('Cache-Control')).toBe('no-store')
    })
})

it('la contraseña temporal es larga y nunca se repite', () => {
  const s = new Set(Array.from({ length: 500 }, contrasenaTemporal))
  expect(s.size).toBe(500)
  for (const c of s) expect(c).toMatch(/^([a-hjkmnp-z2-9]{4}-){4}[a-hjkmnp-z2-9]{4}$/)
})
