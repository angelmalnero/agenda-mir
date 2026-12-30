-- Base: cuentas, perfil, ajustes y registro de administración.
-- Regla general: RLS en todas las tablas expuestas y permisos explícitos. Sin política, no hay acceso.

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated, service_role;

-- Nada de lo que se cree a partir de aquí queda expuesto por defecto.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- permisos según la sesión
-- El rol, la contraseña temporal y el segundo factor viven en app_metadata, que solo cambia el servidor.

create function privado.acceso_usuaria() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) is not null
    and (select auth.jwt()) -> 'app_metadata' ->> 'rol' = 'usuaria'
    and coalesce((select auth.jwt()) -> 'app_metadata' ->> 'contrasena_temporal', 'false') <> 'true'
    and (
      coalesce((select auth.jwt()) -> 'app_metadata' ->> 'segundo_factor', 'false') <> 'true'
      or (select auth.jwt()) ->> 'aal' = 'aal2'
    ), false)
$$;

create function privado.acceso_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) is not null
    and (select auth.jwt()) -> 'app_metadata' ->> 'rol' = 'admin'
    and coalesce((select auth.jwt()) -> 'app_metadata' ->> 'contrasena_temporal', 'false') <> 'true'
    and (select auth.jwt()) ->> 'aal' = 'aal2', false)
$$;

grant execute on function privado.acceso_usuaria(), privado.acceso_admin() to authenticated;

-- ---------------------------------------------------------------- versión y fecha de cambio
create function privado.marcar_cambio() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.creado_en := old.creado_en;
  new.version := old.version + 1;
  new.actualizado_en := now();
  return new;
end
$$;

-- ---------------------------------------------------------------- perfil
create table public.perfiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  apodo text check (char_length(apodo) between 1 and 40),
  etapa text not null default 'sexto' check (etapa in ('sexto', 'intensivo')),
  tour_visto_en timestamptz,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------- ajustes
create table public.ajustes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tema text not null default 'quirofano' check (tema in ('quirofano', 'guardia', 'auto')),
  guardia_desde time not null default '21:30',
  guardia_hasta time not null default '07:30',
  tamano_texto text not null default 'normal' check (tamano_texto in ('normal', 'grande', 'enorme')),
  mostrar_fonen boolean not null default true,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['perfiles', 'ajustes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy crear on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy editar on public.%I for update to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria())) with check (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy borrar on public.%I for delete to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create trigger marcar_cambio before update on public.%I for each row execute function privado.marcar_cambio()', t);
  end loop;
end
$$;

-- ---------------------------------------------------------------- registro de administración
-- Solo guarda qué se hizo y sobre qué cuenta. Nunca emails ni contenido personal.
create table public.registro_admin (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  accion text not null check (accion in ('crear_cuenta', 'desactivar_cuenta', 'activar_cuenta', 'contrasena_temporal')),
  cuenta_id uuid,
  creado_en timestamptz not null default now()
);
create index registro_admin_fecha on public.registro_admin (creado_en desc);
create index registro_admin_admin on public.registro_admin (admin_id);

alter table public.registro_admin enable row level security;
revoke all on public.registro_admin from anon, authenticated;
grant select on public.registro_admin to authenticated;
grant select, insert on public.registro_admin to service_role;
create policy leer on public.registro_admin for select to authenticated using ((select privado.acceso_admin()));

-- ---------------------------------------------------------------- contraseña temporal
-- Cualquier cambio de contraseña quita la marca. Al poner una temporal, el servidor la vuelve a marcar
-- en una llamada posterior, así que el orden siempre es: contraseña primero, marca después.
create function privado.al_cambiar_contrasena() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) - 'contrasena_temporal';
  return new;
end
$$;

create trigger al_cambiar_contrasena
  before update of encrypted_password on auth.users
  for each row when (old.encrypted_password is distinct from new.encrypted_password)
  execute function privado.al_cambiar_contrasena();

-- ---------------------------------------------------------------- segundo factor
-- Si la cuenta tiene un segundo factor verificado, la base de datos lo exige en cada petición.
create function privado.al_cambiar_factor() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare quien uuid := coalesce(new.user_id, old.user_id);
begin
  update auth.users u
     set raw_app_meta_data = case
       when exists (select 1 from auth.mfa_factors f where f.user_id = quien and f.status = 'verified')
         then coalesce(u.raw_app_meta_data, '{}'::jsonb) || '{"segundo_factor": true}'::jsonb
       else coalesce(u.raw_app_meta_data, '{}'::jsonb) - 'segundo_factor'
     end
   where u.id = quien;
  return null;
end
$$;

create trigger al_cambiar_factor
  after insert or update or delete on auth.mfa_factors
  for each row execute function privado.al_cambiar_factor();

grant usage on schema privado to supabase_auth_admin;
grant execute on function privado.al_cambiar_contrasena(), privado.al_cambiar_factor() to supabase_auth_admin;

-- ---------------------------------------------------------------- cerrar las sesiones de una cuenta
-- security definer porque auth.sessions no es accesible para service_role. Solo la llama el servidor
-- tras comprobar sesión, rol de administración y segundo factor.
create function public.cerrar_sesiones(cuenta uuid) returns void
language sql security definer set search_path = ''
as $$ delete from auth.sessions where user_id = cuenta $$;
revoke all on function public.cerrar_sesiones(uuid) from public, anon, authenticated;
grant execute on function public.cerrar_sesiones(uuid) to service_role;
