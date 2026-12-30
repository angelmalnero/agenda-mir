import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { abrir, como, type Bd, type Quien } from './bd'

let bd: Bd
const ana = randomUUID(), bea = randomUUID(), jefe = randomUUID()
const A: Quien = { sub: ana, rol: 'usuaria' }
const ADMIN: Quien = { sub: jefe, rol: 'admin', aal: 'aal2' }
const PERSONALES = ['perfiles', 'ajustes', 'categorias', 'eventos', 'prioridades', 'plantillas', 'pausas', 'envios']
/** Una fila mínima de cada tabla. */
const FILA: Record<string, [string, string]> = {
  perfiles: ['', ''], ajustes: ['', ''],
  categorias: [', id, nombre, color, icono, esfuerzo, movible, minutos, orden', `, 'x', 'X', 'verde', 'libro', 3, true, 60, 1`],
  eventos: [', id, titulo, categoria, inicio, minutos', `, gen_random_uuid(), 'X', 'estudio', '2027-01-13T15:00Z', 60`],
  prioridades: [', id, fecha, texto', `, gen_random_uuid(), '2027-01-13', 'X'`],
  plantillas: [', id, nombre', `, gen_random_uuid(), 'X'`],
  pausas: [', id, nombre, desde, hasta, categorias', `, gen_random_uuid(), 'X', '2027-01-13', '2027-01-14', '{practicas}'`],
  envios: [', id', ', gen_random_uuid()'],
}
const meter = (t: string) => `insert into public.${t} (user_id${FILA[t]![0]}) values ($1${FILA[t]![1]})`

beforeAll(async () => {
  bd = await abrir()
  for (const [id, rol] of [[ana, 'usuaria'], [bea, 'usuaria'], [jefe, 'admin']] as const) {
    await bd.filas(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1, $2, 'x', $3::jsonb)`,
      [id, `${id}@prueba.test`, `{"rol":"${rol}"}`])
  }
  for (const id of [ana, bea]) for (const t of PERSONALES) await bd.filas(meter(t), [id])
  await bd.filas(`insert into public.registro_admin (admin_id, accion, cuenta_id) values ($1, 'crear_cuenta', $2)`, [jefe, ana])
}, 60_000)

afterAll(async () => {
  await bd.filas(`delete from public.registro_admin where admin_id = $1`, [jefe])
  await bd.filas(`delete from auth.users where id in ($1, $2, $3)`, [ana, bea, jefe])
  await bd.cerrar()
})

const cuantas = (q: Quien, t: string) => como(bd, q, async (f) => (await f(`select * from public.${t}`)).length)

describe('sin sesión', () => {
  it.each([...PERSONALES, 'registro_admin'])('no se puede leer %s', async (t) => {
    await expect(cuantas({}, t)).rejects.toThrow(/permission denied/)
  })
})

describe.each(PERSONALES)('tabla %s', (t) => {
  it('cada una ve solo lo suyo', async () => {
    const filas = await como(bd, A, (f) => f<{ user_id: string }>(`select user_id from public.${t}`))
    expect(filas).toEqual([{ user_id: ana }])
  })
  it('no se cambia ni se borra lo de otra', async () => {
    const [e, d] = await como(bd, A, async (f) => [
      await f(`update public.${t} set creado_en = now() where user_id = $1 returning 1`, [bea]),
      await f(`delete from public.${t} where user_id = $1 returning 1`, [bea]),
    ])
    expect([e, d]).toEqual([[], []])
  })
  it('no se crea a nombre de otra ni se le regala una fila', async () => {
    await expect(como(bd, A, async (f) => { await f(`delete from public.${t}`); await f(meter(t), [jefe]) }))
      .rejects.toThrow(/row-level security/)
    await expect(como(bd, A, (f) => f(`update public.${t} set user_id = $1`, [jefe]))).rejects.toThrow(/row-level security/)
  })
  it('admin no la lee, ni con segundo factor', async () => expect(await cuantas(ADMIN, t)).toBe(0))
  it('con contraseña temporal no se lee nada', async () => expect(await cuantas({ ...A, temporal: true }, t)).toBe(0))
  it('con segundo factor activado hace falta aal2', async () => {
    expect(await cuantas({ ...A, factor: true }, t)).toBe(0)
    expect(await cuantas({ ...A, factor: true, aal: 'aal2' }, t)).toBe(1)
  })
  it('un rol puesto en user_metadata no sirve', async () => expect(await cuantas({ sub: ana }, t)).toBe(0))
})

describe('administración', () => {
  it('el registro exige rol admin y segundo factor', async () => {
    const mias = (q: Quien) => como(bd, q, async (f) => (await f(`select 1 from public.registro_admin where admin_id = $1`, [jefe])).length)
    expect(await mias(ADMIN)).toBe(1)
    expect(await mias({ ...ADMIN, aal: 'aal1' })).toBe(0)
    expect(await mias(A)).toBe(0)
  })
  it('nadie escribe el registro desde su sesión', async () => {
    await expect(como(bd, ADMIN, (f) => f(`insert into public.registro_admin (accion) values ('crear_cuenta')`))).rejects.toThrow(/permission denied/)
  })
  it.each([['usuaria', A], ['admin', ADMIN]])('%s no puede cerrar sesiones ajenas', async (_n, q) => {
    await expect(como(bd, q, (f) => f(`select public.cerrar_sesiones($1)`, [bea]))).rejects.toThrow(/permission denied/)
  })
  it('nadie se sube el rol', async () => {
    await expect(como(bd, A, (f) => f(`update auth.users set raw_app_meta_data = '{"rol":"admin"}' where id = $1`, [ana]))).rejects.toThrow(/permission denied/)
  })
})

describe('marcas de la cuenta', () => {
  const meta = async (f: Bd['filas']) => (await f<{ m: Record<string, unknown> }>(`select raw_app_meta_data m from auth.users where id = $1`, [ana]))[0]!.m
  const auth: Quien = { bd: 'supabase_auth_admin' }
  it('cambiar la contraseña quita la marca de temporal y conserva el rol', async () => {
    const [antes, despues] = await como(bd, auth, async (f) => {
      await f(`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"contrasena_temporal":true}' where id = $1`, [ana])
      const a = await meta(f)
      await f(`update auth.users set encrypted_password = 'y' where id = $1`, [ana])
      return [a, await meta(f)]
    })
    expect(antes).toMatchObject({ contrasena_temporal: true })
    expect(despues).toEqual({ rol: 'usuaria' })
  })
  it('verificar un segundo factor lo hace obligatorio, y quitarlo lo desactiva', async () => {
    const r = await como(bd, auth, async (f) => {
      await f(`insert into auth.mfa_factors (id, user_id, status, factor_type, created_at, updated_at) values (gen_random_uuid(), $1, 'unverified', 'totp', now(), now())`, [ana])
      const a = await meta(f)
      await f(`update auth.mfa_factors set status = 'verified' where user_id = $1`, [ana])
      const b = await meta(f)
      await f(`delete from auth.mfa_factors where user_id = $1`, [ana])
      return [a.segundo_factor, b.segundo_factor, (await meta(f)).segundo_factor]
    })
    expect(r).toEqual([undefined, true, undefined])
  })
})

it('todas las tablas públicas tienen RLS y alguna política', async () => {
  const malas = await bd.filas(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))`)
  expect(malas).toEqual([])
})
it('anon no tiene permisos en ninguna tabla ni función pública', async () => {
  const malas = await bd.filas(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p','v') and has_table_privilege('anon', c.oid, 'select,insert,update,delete')
    union all select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`)
  expect(malas).toEqual([])
})
