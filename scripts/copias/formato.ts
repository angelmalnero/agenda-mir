import { gunzipSync } from 'node:zlib'
import { Decrypter } from 'age-encryption'

export interface Copia {
  formato: 1; creada: string; cuentas: number
  migraciones: { version: string; name: string | null; statements: string[] }[]
  esquema: string; datos: string
}

/** Descifra en memoria: nada sin cifrar toca el disco. */
export async function abrirCopia(cifrada: Uint8Array, clavePrivada: string): Promise<Copia> {
  const d = new Decrypter()
  d.addIdentity(clavePrivada.trim())
  const c = JSON.parse(gunzipSync(await d.decrypt(cifrada)).toString('utf8')) as Copia
  if (c.formato !== 1 || !c.migraciones?.length || !c.datos?.includes('INSERT INTO auth.users ')) throw new Error('El archivo no parece una copia de la agenda')
  return c
}

/** pg_dump añade una orden que solo entiende psql, en la cabecera y al final. Lo demás no se toca: puede ser el texto de una nota. */
export function sinOrdenesDePsql(sql: string): string {
  const [entera, cabecera, marca] = /^((?:--[^\n]*\n|\s*\n)*)\\restrict (\w+)\r?\n/.exec(sql) ?? []
  if (!entera) return sql
  return cabecera + sql.slice(entera.length).replace(new RegExp(`\\n\\\\unrestrict ${marca}\\s*$`), '\n')
}

/** Una sola conexión, que admita varias órdenes por texto. */
export interface Destino {
  ejecutar(sql: string): Promise<unknown>
  filas<T>(sql: string, params?: unknown[]): Promise<T[]>
}
export class DestinoOcupado extends Error {
  readonly cuentas: number
  constructor(cuentas: number) { super('El destino ya tiene datos'); this.cuentas = cuentas }
}

/** O entra todo o no cambia nada. Con `vaciar`, borra antes lo que haya. */
export async function restaurar(bd: Destino, c: Copia, { vaciar = false } = {}): Promise<{ cuentas: number; tablas: Record<string, number> }> {
  await bd.ejecutar('begin')
  try {
    // En un proyecto nuevo aún no hay tablas: se crean con las mismas migraciones que tenía el original.
    await bd.ejecutar(`create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`)
    const hechas = new Set((await bd.filas<{ version: string }>('select version from supabase_migrations.schema_migrations')).map((m) => m.version))
    for (const m of c.migraciones) {
      if (hechas.has(m.version)) continue
      await bd.ejecutar(m.statements.join(';\n'))
      await bd.filas('insert into supabase_migrations.schema_migrations (version, name, statements) select $1, $2, array(select jsonb_array_elements_text($3::text::jsonb))', [m.version, m.name, JSON.stringify(m.statements)])
    }
    const suyas = (await bd.filas<{ t: string }>(`select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname in ('public', 'privado') order by 1`)).map((x) => x.t)
    const contar = async (t: string) => Number((await bd.filas<{ n: string }>(`select count(*) n from ${t}`))[0]!.n)
    const antes = await contar('auth.users')
    let ocupado = antes > 0
    for (const t of suyas) ocupado ||= (await contar(t)) > 0
    if (ocupado && !vaciar) throw new DestinoOcupado(antes)
    if (ocupado) await bd.ejecutar(`truncate ${suyas.join(', ')}; delete from auth.users`)
    // Sin disparadores: las versiones, las fechas y los permisos quedan como estaban.
    await bd.ejecutar(`set local session_replication_role = replica;\n${sinOrdenesDePsql(c.datos)};\nset local session_replication_role = origin; set row_security = on; select pg_catalog.set_config('search_path', 'public', false)`)
    const cuentas = await contar('auth.users')
    if (cuentas !== c.cuentas) throw new Error(`La copia tenía ${c.cuentas} cuentas y han entrado ${cuentas}`)
    const tablas: Record<string, number> = {}
    for (const t of suyas) tablas[t] = await contar(t)
    await bd.ejecutar('commit')
    return { cuentas, tablas }
  } catch (e) {
    await bd.ejecutar('rollback').catch(() => {})
    throw e
  }
}
