-- Concentración, notas para luego, bienvenida y copias de seguridad.

alter table public.perfiles
  add column examen date,
  add column bienvenida_en timestamptz,
  add column consejos text[] not null default '{}' check (cardinality(consejos) <= 20);

alter table public.ajustes
  add column ritmo text not null default '50-10' check (ritmo ~ '^(libre|[1-9][0-9]{0,2}-[1-9][0-9]{0,2})$'),
  add column sonido boolean not null default false,
  add column vibracion boolean not null default true,
  add column pantalla_encendida boolean not null default true;

-- Una sesión guarda cuándo empezó y acabó cada tramo. Los minutos siempre se calculan de ahí.
create table public.sesiones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  evento_id uuid,
  titulo text not null check (char_length(titulo) between 1 and 200),
  asignatura text check (char_length(asignatura) between 1 and 60),
  categoria text not null check (char_length(categoria) <= 40),
  empezada timestamptz not null,
  tramos jsonb not null check (jsonb_typeof(tramos) = 'array' and jsonb_array_length(tramos) between 1 and 500),
  acabada boolean not null default false,
  correccion smallint check (correccion between 0 and 1440),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create index sesiones_fecha on public.sesiones (user_id, empezada);
create index sesiones_activas on public.sesiones (user_id) where not acabada;

create table public.apuntes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  texto text not null check (char_length(texto) between 1 and 500),
  hecho boolean not null default false,
  fecha date not null,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['sesiones', 'apuntes'] loop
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

-- Una sola sesión en marcha entre todos los dispositivos: al empezar otra, la anterior acaba en ese momento.
create function privado.una_sesion() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  update public.sesiones s set
    acabada = true,
    tramos = case when s.tramos -> -1 ->> 'fin' is null
      then jsonb_set(s.tramos, array[(jsonb_array_length(s.tramos) - 1)::text, 'fin'],
        to_jsonb(to_char(greatest(new.empezada, (s.tramos -> -1 ->> 'inicio')::timestamptz) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))
      else s.tramos end
  where s.user_id = new.user_id and s.id <> new.id and not s.acabada;
  return new;
end
$$;
create trigger una_sesion before insert or update of acabada on public.sesiones
  for each row when (not new.acabada) execute function privado.una_sesion();

create or replace function privado.columnas(tabla text) returns text
language sql immutable security invoker set search_path = ''
as $$
  select case tabla
    when 'ajustes' then 'tema, guardia_desde, guardia_hasta, tamano_texto, mostrar_fonen, dormir, despertar, comidas, margen, dias_libres, ritmo, sonido, vibracion, pantalla_encendida'
    when 'perfiles' then 'apodo, etapa, tour_visto_en, examen, bienvenida_en, consejos'
    when 'categorias' then 'nombre, color, icono, esfuerzo, movible, minutos, orden, oculta'
    when 'eventos' then 'titulo, categoria, inicio, minutos, zona, regla, hasta, excepciones, serie_id, fecha_original, plantilla_id, lugar, con, viaje, notas, esfuerzo, movible'
    when 'prioridades' then 'fecha, texto, hecha, orden'
    when 'plantillas' then 'nombre, bloques'
    when 'pausas' then 'nombre, desde, hasta, categorias'
    when 'sesiones' then 'evento_id, titulo, asignatura, categoria, empezada, tramos, acabada, correccion'
    when 'apuntes' then 'texto, hecho, fecha'
  end
$$;

create or replace function public.leer_inicio(desde date, hasta date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'perfil', (select privado.limpia(to_jsonb(p)) - 'version' from public.perfiles p where p.user_id = (select auth.uid())),
    'ajustes', (select privado.limpia(to_jsonb(a)) - 'version' from public.ajustes a where a.user_id = (select auth.uid())),
    'categorias', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(c))), '[]'::jsonb) from public.categorias c where c.user_id = (select auth.uid())),
    'prioridades', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.orden, p.id), '[]'::jsonb) from public.prioridades p where p.user_id = (select auth.uid()) and p.fecha between leer_inicio.desde and leer_inicio.hasta),
    'plantillas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.creado_en, p.id), '[]'::jsonb) from public.plantillas p where p.user_id = (select auth.uid())),
    'pausas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.desde, p.id), '[]'::jsonb) from public.pausas p where p.user_id = (select auth.uid())),
    'sesiones', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(s)) order by s.empezada, s.id), '[]'::jsonb) from public.sesiones s where s.user_id = (select auth.uid()) and (not s.acabada or s.empezada >= (leer_inicio.desde::timestamp at time zone 'Europe/Madrid'))),
    'apuntes', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(a)) order by a.creado_en, a.id), '[]'::jsonb) from public.apuntes a where a.user_id = (select auth.uid()) and (not a.hecho or a.fecha >= leer_inicio.desde)),
    'eventos', public.leer_eventos(leer_inicio.desde, leer_inicio.hasta)
  )
$$;

-- ---------------------------------------------------------------- sus datos, enteros
create function public.exportar_datos() returns jsonb
language sql stable security invoker set search_path = ''
as $$ select public.leer_inicio('1900-01-01', '9999-12-30') $$;

-- Borra todo lo suyo y, si le llegan datos, los pone en su lugar. O entra todo o no cambia nada.
create function public.sustituir_datos(datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare t text; cols text; yo uuid := (select auth.uid());
begin
  if not (select privado.acceso_usuaria()) then raise exception 'sin permiso' using errcode = '42501'; end if;
  foreach t in array array['eventos', 'categorias', 'prioridades', 'plantillas', 'pausas', 'sesiones', 'apuntes', 'perfiles', 'ajustes'] loop
    cols := privado.columnas(t);
    execute format('delete from public.%I where user_id = $1', t) using yo;
    if t in ('perfiles', 'ajustes') then
      if datos -> t is null then continue; end if;
      execute format('insert into public.%I (user_id) values ($1)', t) using yo;
      execute format('update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(t, $2) r) where t.user_id = $1', t, cols, 'r.' || replace(cols, ', ', ', r.')) using yo, datos -> t;
    else
      execute format('insert into public.%1$I (user_id, id, %2$s) select $1, r.id, %3$s from jsonb_populate_recordset(null::public.%1$I, coalesce($2, ''[]''::jsonb)) r', t, cols, 'r.' || replace(cols, ', ', ', r.')) using yo, datos -> t;
    end if;
  end loop;
end
$$;
revoke all on function public.exportar_datos(), public.sustituir_datos(jsonb) from public, anon;
grant execute on function public.exportar_datos(), public.sustituir_datos(jsonb) to authenticated;

-- ---------------------------------------------------------------- copias de seguridad
-- Solo la fecha y el tamaño de cada copia, para que Administración vea que siguen saliendo.
create table public.copias (
  id bigint generated always as identity primary key,
  bytes bigint not null check (bytes > 0),
  creado_en timestamptz not null default now()
);
-- El aviso lo manda quien hace la copia, con una clave aleatoria de la que aquí solo está el resumen SHA-256.
create table privado.clave_copia (
  unica boolean primary key default true check (unica),
  resumen text not null check (resumen ~ '^[0-9a-f]{64}$')
);
alter table public.copias enable row level security;
alter table privado.clave_copia enable row level security;
revoke all on public.copias from anon, authenticated;
revoke all on privado.clave_copia from anon, authenticated;
grant usage on schema privado to anon;
grant select on privado.clave_copia to anon;
create policy leer on privado.clave_copia for select to anon using (true);
grant select on public.copias to authenticated;
grant insert (bytes) on public.copias to anon;
create policy leer on public.copias for select to authenticated using ((select privado.acceso_admin()));
create policy avisar on public.copias for insert to anon with check (
  exists (select 1 from privado.clave_copia c
    where c.resumen = encode(sha256(convert_to(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-copia', ''), 'UTF8')), 'hex')));

-- Rol de solo lectura para sacar las copias. Nace sin poder entrar: se activa al configurarlas.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'copias') then
    create role copias nologin bypassrls connection limit 3;
  end if;
end
$$;
grant pg_read_all_data to copias;
alter role copias set default_transaction_read_only = on;
