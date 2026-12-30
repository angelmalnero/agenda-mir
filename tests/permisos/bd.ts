import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import postgres from 'postgres'

/**
 * Las mismas pruebas corren en dos sitios:
 * - por defecto, en un PostgreSQL embebido con lo mínimo de Supabase Auth;
 * - con BD_LOCAL_URL, en el Supabase local de verdad.
 */
export interface Bd {
  filas<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
  cerrar(): Promise<void>
  real: boolean
}

export const AUTH_MINIMO = `
create role anon nologin; create role authenticated nologin;
create role service_role nologin bypassrls; create role supabase_auth_admin nologin;
create schema auth authorization supabase_auth_admin;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase concede todo por defecto: la migración tiene que quitarlo.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, encrypted_password text, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade);
create table auth.identities (id uuid primary key default gen_random_uuid(), provider_id text not null, user_id uuid not null references auth.users on delete cascade, identity_data jsonb not null, provider text not null);
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade, status text, factor_type text, created_at timestamptz default now(), updated_at timestamptz default now());
alter table auth.users owner to supabase_auth_admin;
alter table auth.sessions owner to supabase_auth_admin;
alter table auth.mfa_factors owner to supabase_auth_admin;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
`

export async function abrir(): Promise<Bd> {
  const url = process.env.BD_LOCAL_URL
  if (url) {
    const { hostname } = new URL(url)
    if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('Estas pruebas solo se ejecutan en local')
    const sql = postgres(url, { max: 1, onnotice: () => {} })
    return {
      real: true,
      filas: async <T,>(q: string, p: unknown[] = []) => (await sql.unsafe(q, p as never[])) as unknown as T[],
      cerrar: () => sql.end(),
    }
  }
  const db = await PGlite.create()
  await db.exec(AUTH_MINIMO)
  const dir = new URL('../../supabase/migrations/', import.meta.url)
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'))
  return {
    real: false,
    filas: async <T,>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows,
    cerrar: () => db.close(),
  }
}

export interface Quien { sub?: string; rol?: string; aal?: string; temporal?: boolean; factor?: boolean; bd?: string }

/** Ejecuta algo con la sesión de alguien y lo deshace siempre al terminar. */
export async function como<T>(bd: Bd, q: Quien, fn: (f: Bd['filas']) => Promise<T>): Promise<T> {
  const claims = q.sub
    ? JSON.stringify({ sub: q.sub, role: 'authenticated', aal: q.aal ?? 'aal1',
        app_metadata: { rol: q.rol, contrasena_temporal: q.temporal, segundo_factor: q.factor },
        user_metadata: { rol: 'admin' } })
    : ''
  await bd.filas('begin')
  try {
    await bd.filas(`select set_config('request.jwt.claims', $1, true)`, [claims])
    await bd.filas(`set local role ${q.bd ?? (q.sub ? 'authenticated' : 'anon')}`)
    return await fn(bd.filas)
  } finally {
    await bd.filas('rollback')
  }
}
