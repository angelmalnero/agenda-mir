import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { PGlite } from '@electric-sql/pglite'
import { pgDump } from '@electric-sql/pglite-tools/pg_dump'
import { Encrypter, generateX25519Identity, identityToRecipient } from 'age-encryption'
import { beforeAll, describe, expect, it } from 'vitest'
import { caducadas } from '../../plantilla-copias/retener.mjs'
import { resumen, scram } from '../../scripts/copias/claves'
import { ensayar } from '../../scripts/copias/ensayo'
import { abrirCopia, DestinoOcupado, restaurar, sinOrdenesDePsql, type Copia, type Destino } from '../../scripts/copias/formato'
import { poner } from '../../src/compartido/cambios'
import { empezar } from '../../src/compartido/concentracion'
import { ev } from '../unidad/agenda.test'
import { AUTH_MINIMO, como, type Bd } from '../permisos/bd'

// El recorrido completo con datos ficticios: exportar con los mismos argumentos que la copia diaria, cifrar, descifrar y restaurar.
const dir = new URL('../../supabase/migrations/', import.meta.url)
const migraciones = readdirSync(dir).sort().map((f) => ({ version: f.slice(0, 14), name: f.slice(15, -4), statements: [readFileSync(new URL(f, dir), 'utf8')] }))
const nueva = async () => { const db = await PGlite.create(); await db.exec(AUTH_MINIMO); return db }
const destino = (db: PGlite): Destino => ({ ejecutar: (q) => db.exec(q), filas: async <T,>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows })
const comoBd = (db: PGlite): Bd => ({ real: false, cerrar: () => db.close(), filas: async <T,>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows })
const argumentos = (cual: 'schema' | 'data') => {
  const sh = readFileSync(new URL('../../plantilla-copias/copiar.sh', import.meta.url), 'utf8').replaceAll('\\\n', ' ')
  return new RegExp(`pg pg_dump (--${cual}-only.*?) >`).exec(sh)![1]!.trim().split(/\s+/).map((a) => a.replaceAll("'", ''))
}
const TABLAS = `select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname in ('public', 'privado') or (schemaname = 'auth' and tablename in ('users', 'identities', 'mfa_factors')) order by 1`
async function todo(db: PGlite) {
  const r: Record<string, unknown> = {}
  for (const { t } of (await db.query<{ t: string }>(TABLAS)).rows) r[t] = (await db.query<{ f: string }>(`select to_jsonb(x)::text f from ${t} x order by 1`)).rows.map((x) => x.f)
  return r
}

const ana = randomUUID(), bea = randomUUID(), A = { sub: ana, rol: 'usuaria' }
let origen: PGlite, copia: Copia, cifrada: Uint8Array, privada: string, original: Record<string, unknown>
beforeAll(async () => {
  origen = await nueva()
  for (const m of migraciones) await origen.exec(m.statements[0]!)
  for (const id of [ana, bea]) {
    await origen.query(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1, $2, '$2a$10$x', '{"rol":"usuaria"}')`, [id, `${id}@prueba.test`])
    await origen.query(`insert into auth.identities (provider_id, user_id, identity_data, provider) values ($1::text, $2, '{}', 'email')`, [id, id])
  }
  await origen.query(`insert into auth.mfa_factors (user_id, status, factor_type) values ($1, 'verified', 'totp')`, [bea])
  await origen.exec(`insert into public.copias (bytes) values (10), (20); insert into privado.clave_copia (resumen) values ('${resumen('x')}')`)
  const uno = ev('Prácticas; "raras"', 'practicas', '2027-01-13', '08:00', 360, { regla: 'FREQ=WEEKLY;BYDAY=WE', notas: "l'altra\n\\d; -- no\n$$ñ€$$", excepciones: ['2027-01-20'] })
  const cambios = [poner('eventos', uno), poner('eventos', { ...uno, version: 1, titulo: 'Cambiada' }), poner('sesiones', empezar({ titulo: 'Cardio', categoria: 'estudio', evento_id: uno.id, asignatura: null }, '50-10', Date.parse('2027-01-13T16:00:00Z')))]
  await origen.query(`select set_config('request.jwt.claims', $1, false)`, [JSON.stringify({ sub: ana, app_metadata: { rol: 'usuaria' } })])
  await origen.query('select public.guardar_cambios($1, $2::text::jsonb)', [randomUUID(), JSON.stringify(cambios)])
  original = await todo(origen)

  // Esta versión de prueba de pg_dump quita las órdenes de psql que sí pone la de verdad.
  const sacar = async (que: 'schema' | 'data') => `--\n-- PostgreSQL database dump\n--\n\n\\restrict aB3\n\n${await (await pgDump({ pg: origen, args: argumentos(que) })).text()}\n\\unrestrict aB3\n\n`
  const contenido: Copia = { formato: 1, creada: '2027-01-13T03:17:00Z', cuentas: 2, migraciones, esquema: await sacar('schema'), datos: await sacar('data') }
  privada = await generateX25519Identity()
  const e = new Encrypter()
  e.addRecipient(await identityToRecipient(privada))
  cifrada = await e.encrypt(gzipSync(JSON.stringify(contenido)))
  copia = await abrirCopia(cifrada, privada)
}, 90_000)

describe('restaurar', () => {
  it('en un proyecto nuevo queda idéntico: datos, versiones, cuentas y permisos', async () => {
    const db = await nueva()
    const r = await restaurar(destino(db), copia)
    expect(r).toMatchObject({ cuentas: 2, tablas: { 'public.eventos': 1, 'public.sesiones': 1, 'public.copias': 2, 'privado.clave_copia': 1 } })
    expect(await todo(db)).toEqual(original)
    const bd = comoBd(db)
    expect(await como(bd, A, (f) => f('select titulo, version from public.eventos'))).toEqual([{ titulo: 'Cambiada', version: 2 }])
    expect(await como(bd, { sub: bea, rol: 'usuaria' }, (f) => f('select titulo from public.eventos'))).toEqual([])
    // La numeración sigue donde estaba.
    expect((await db.query<{ id: number }>('insert into public.copias (bytes) values (1) returning id')).rows[0]!.id).toBe(3)
  }, 60_000)

  it('no pisa un destino con datos, y si se confirma lo sustituye entero', async () => {
    const db = await nueva(), d = destino(db)
    await restaurar(d, copia)
    await db.exec(`update public.eventos set titulo = 'Más nueva'; insert into auth.users (id) values (gen_random_uuid())`)
    const antes = await todo(db)
    await expect(restaurar(d, copia)).rejects.toBeInstanceOf(DestinoOcupado)
    expect(await todo(db)).toEqual(antes)
    await restaurar(d, copia, { vaciar: true })
    expect(await todo(db)).toEqual(original)
  }, 60_000)

  it('si algo falla a mitad, el destino se queda como estaba', async () => {
    const db = await nueva(), d = destino(db)
    await restaurar(d, copia)
    await db.exec(`update public.eventos set titulo = 'Más nueva'`)
    const antes = await todo(db)
    await expect(restaurar(d, { ...copia, datos: copia.datos.replace('INSERT INTO public.eventos ', 'INSERT INTO public.no_existe ') }, { vaciar: true })).rejects.toThrow(/no_existe/)
    await expect(restaurar(d, { ...copia, cuentas: 5 }, { vaciar: true })).rejects.toThrow(/5 cuentas/)
    expect(await todo(db)).toEqual(antes)
  }, 60_000)

  it('la comprobación en memoria usa el esquema guardado y encuentra lo mismo', async () => {
    const r = await ensayar(copia)
    expect(await todo(r.bd)).toEqual(original)
    expect(r.cuentas).toBe(2)
  }, 60_000)
})

describe('cifrado', () => {
  it('sin la clave privada, o con el archivo tocado, no se abre', async () => {
    expect(Buffer.from(cifrada).toString('latin1')).not.toContain('Cambiada')
    await expect(abrirCopia(cifrada, await generateX25519Identity())).rejects.toThrow()
    const tocada = Uint8Array.from(cifrada); tocada[tocada.length - 5]! ^= 1
    await expect(abrirCopia(tocada, privada)).rejects.toThrow()
  })
  it('solo quita la orden de psql que añade pg_dump, no el texto de una nota', () => {
    expect(sinOrdenesDePsql("--\n\n\\restrict abc\nselect '\n\\restrict abc\n';\n\\unrestrict abc\n\n")).toBe("--\n\nselect '\n\\restrict abc\n';\n")
    const sin = "--\nselect '\n\\restrict abc\n';\n"
    expect(sinOrdenesDePsql(sin)).toBe(sin)
  })
  it('el resumen de la contraseña es el mismo que calcula PostgreSQL', async () => {
    const db = await PGlite.create()
    await db.exec(`set password_encryption = 'scram-sha-256'; create role prueba login password 'una-contraseña-larga'`)
    const { rolpassword: p } = (await db.query<{ rolpassword: string }>(`select rolpassword from pg_authid where rolname = 'prueba'`)).rows[0]!
    const [, vueltas, sal] = /^SCRAM-SHA-256\$(\d+):([^$]+)\$/.exec(p)!
    expect(scram('una-contraseña-larga', Buffer.from(sal!, 'base64'), Number(vueltas))).toBe(p)
  })
})

describe('cuánto se guardan', () => {
  const dia = (n: number) => `copia-${new Date(Date.UTC(2028, 0, 31) - n * 86_400_000).toISOString().slice(0, 10)}-0317`
  it('30 diarias y la primera de cada uno de los 12 últimos meses', () => {
    const todas = Array.from({ length: 500 }, (_, i) => dia(i)), fuera = new Set(caducadas(todas)), quedan = todas.filter((m) => !fuera.has(m))
    expect(quedan.slice(0, 30)).toEqual(todas.slice(0, 30))
    expect(quedan.slice(30).every((m) => m.slice(14, 16) === '01')).toBe(true)
    expect(new Set(quedan.map((m) => m.slice(6, 13))).size).toBe(12)
  })
  it('nunca toca otras releases ni la última de un día repetido', () => {
    expect(caducadas(['v1', 'copia-2027-01-02-0900', 'copia-2027-01-02-0317', 'copia-2027-01-01-0317', 'copia-2027-01-02-0500'])).toEqual(['copia-2027-01-02-0500', 'copia-2027-01-02-0317'])
  })
})
