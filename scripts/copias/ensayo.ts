import { PGlite } from '@electric-sql/pglite'
import { sinOrdenesDePsql, type Copia } from './formato.ts'

/** Monta la copia en un PostgreSQL en memoria, sin Docker ni conexión. Sirve para saber que se puede abrir y está entera. */
export async function ensayar(c: Copia): Promise<{ cuentas: number; tablas: Record<string, number>; bd: PGlite }> {
  const bd = await PGlite.create()
  const esquema = sinOrdenesDePsql(c.esquema)
  const roles = new Set(['anon', 'authenticated', 'service_role', ...[...esquema.matchAll(/ TO ("?)([a-z_][a-z0-9_]*)\1(?: WITH GRANT OPTION)?;$/gm)].map((m) => m[2]!)])
  for (const r of roles) if (r !== 'postgres' && r !== 'public') await bd.exec(`create role "${r}" nologin`)
  await bd.exec(esquema.replace(/^CREATE SCHEMA (\w+);$/gm, 'CREATE SCHEMA IF NOT EXISTS $1;'))
  await bd.exec(`begin; set local session_replication_role = replica;\n${sinOrdenesDePsql(c.datos)};\nset local session_replication_role = origin; commit; set row_security = on; set search_path = public`)
  const contar = async (t: string) => Number((await bd.query<{ n: string }>(`select count(*) n from ${t}`)).rows[0]!.n)
  const tablas: Record<string, number> = {}
  for (const { t } of (await bd.query<{ t: string }>(`select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname in ('public', 'privado') order by 1`)).rows) tablas[t] = await contar(t)
  const cuentas = await contar('auth.users')
  if (cuentas !== c.cuentas) throw new Error(`La copia tenía ${c.cuentas} cuentas y han entrado ${cuentas}`)
  return { cuentas, tablas, bd }
}
