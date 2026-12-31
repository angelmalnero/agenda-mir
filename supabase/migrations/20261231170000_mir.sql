-- MIR, prácticas y TFG.

alter table public.perfiles
  add column vuelta smallint not null default 1 check (vuelta between 1 and 12),
  add column tfg_titulo text check (char_length(tfg_titulo) between 1 and 200),
  add column tfg_tutor text check (char_length(tfg_tutor) between 1 and 100);

-- Los datos del examen son los de convocatorias recientes y se pueden cambiar.
alter table public.ajustes
  add column intervalos smallint[] not null default '{1,7,21,60}' check (cardinality(intervalos) between 1 and 8 and 0 < all (intervalos) and 400 > all (intervalos)),
  add column examen_preguntas smallint not null default 200 check (examen_preguntas between 1 and 500),
  add column examen_reserva smallint not null default 10 check (examen_reserva between 0 and 50),
  add column examen_minutos smallint not null default 270 check (examen_minutos between 1 and 720),
  add column fallos_restan smallint not null default 3 check (fallos_restan between 1 and 10);

-- Asignaturas y vueltas. `temas` es [{nombre, vistas: {"1": "2027-01-10"}}]: qué día se vio cada tema en cada vuelta.
create table public.asignaturas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 60),
  -- Los pone cada persona: no son datos oficiales.
  peso text check (peso in ('alta', 'media', 'baja')),
  dificultad smallint check (dificultad between 1 and 5),
  temas jsonb not null default '[]' check (jsonb_typeof(temas) = 'array' and jsonb_array_length(temas) <= 200),
  orden integer not null default 0,
  repaso date,
  repasos smallint not null default 0 check (repasos between 0 and 50),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.vueltas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  numero smallint not null check (numero between 1 and 12),
  desde date,
  hasta date,
  check (hasta >= desde),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.tests (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  evento_id uuid,
  sesion_id uuid,
  asignatura text check (char_length(asignatura) between 1 and 60),
  hecho_en timestamptz not null,
  total smallint not null check (total between 1 and 500),
  aciertos smallint check (aciertos >= 0),
  fallos smallint check (fallos >= 0),
  estado text not null check (estado in ('pendiente', 'hecho', 'descartado')),
  check (coalesce(aciertos, 0) + coalesce(fallos, 0) <= total),
  check (estado <> 'hecho' or (aciertos is not null and fallos is not null)),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create index tests_fecha on public.tests (user_id, hecho_en);
-- El percentil, el puesto y los participantes los da la academia. La app no los calcula nunca.
create table public.simulacros (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  evento_id uuid,
  titulo text not null check (char_length(titulo) between 1 and 200),
  fecha date not null,
  preguntas smallint not null check (preguntas between 1 and 500),
  aciertos smallint check (aciertos >= 0),
  fallos smallint check (fallos >= 0),
  percentil numeric(4, 1) check (percentil between 0 and 100),
  puesto integer check (puesto > 0),
  participantes integer check (participantes > 0),
  por_asignatura jsonb not null default '{}' check (jsonb_typeof(por_asignatura) = 'object'),
  cerrado boolean not null default false,
  check (coalesce(aciertos, 0) + coalesce(fallos, 0) <= preguntas),
  check (puesto <= participantes),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.errores (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  asignatura text check (char_length(asignatura) between 1 and 60),
  concepto text not null check (char_length(concepto) between 1 and 200),
  motivo text not null check (motivo in ('no-sabia', 'confundi', 'lei-mal', 'dude')),
  nota text check (char_length(nota) between 1 and 1000),
  veces smallint not null default 1 check (veces between 1 and 200),
  simulacro_id uuid,
  test_id uuid,
  fecha date not null,
  repaso date,
  repasos smallint not null default 0 check (repasos between 0 and 50),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.rotaciones (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  servicio text not null check (char_length(servicio) between 1 and 100),
  lugar text check (char_length(lugar) between 1 and 200),
  tutor text check (char_length(tutor) between 1 and 100),
  horario text check (char_length(horario) between 1 and 100),
  desde date not null,
  hasta date not null,
  check (hasta >= desde),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.hitos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 100),
  fecha date,
  confirmada boolean not null default true,
  hecho boolean not null default false,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.tareas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  texto text not null check (char_length(texto) between 1 and 200),
  hecha boolean not null default false,
  orden integer not null default 0,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.notas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  texto text not null check (char_length(texto) between 1 and 5000),
  fecha date not null,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['asignaturas', 'vueltas', 'tests', 'simulacros', 'errores', 'rotaciones', 'hitos', 'tareas', 'notas'] loop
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

create or replace function privado.columnas(tabla text) returns text
language sql immutable security invoker set search_path = ''
as $$
  select case tabla
    when 'ajustes' then 'tema, guardia_desde, guardia_hasta, tamano_texto, mostrar_fonen, dormir, despertar, comidas, margen, dias_libres, ritmo, sonido, vibracion, pantalla_encendida, intervalos, examen_preguntas, examen_reserva, examen_minutos, fallos_restan'
    when 'perfiles' then 'apodo, etapa, tour_visto_en, examen, bienvenida_en, consejos, vuelta, tfg_titulo, tfg_tutor'
    when 'categorias' then 'nombre, color, icono, esfuerzo, movible, minutos, orden, oculta'
    when 'eventos' then 'titulo, categoria, inicio, minutos, zona, regla, hasta, excepciones, serie_id, fecha_original, plantilla_id, lugar, con, viaje, notas, esfuerzo, movible'
    when 'prioridades' then 'fecha, texto, hecha, orden'
    when 'plantillas' then 'nombre, bloques'
    when 'pausas' then 'nombre, desde, hasta, categorias'
    when 'sesiones' then 'evento_id, titulo, asignatura, categoria, empezada, tramos, acabada, correccion'
    when 'apuntes' then 'texto, hecho, fecha'
    when 'asignaturas' then 'nombre, peso, dificultad, temas, orden, repaso, repasos'
    when 'vueltas' then 'numero, desde, hasta'
    when 'tests' then 'evento_id, sesion_id, asignatura, hecho_en, total, aciertos, fallos, estado'
    when 'simulacros' then 'evento_id, titulo, fecha, preguntas, aciertos, fallos, percentil, puesto, participantes, por_asignatura, cerrado'
    when 'errores' then 'asignatura, concepto, motivo, nota, veces, simulacro_id, test_id, fecha, repaso, repasos'
    when 'rotaciones' then 'servicio, lugar, tutor, horario, desde, hasta'
    when 'hitos' then 'nombre, fecha, confirmada, hecho'
    when 'tareas' then 'texto, hecha, orden'
    when 'notas' then 'texto, fecha'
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
    'asignaturas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.orden, x.id), '[]'::jsonb) from public.asignaturas x where x.user_id = (select auth.uid())),
    'vueltas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.numero, x.id), '[]'::jsonb) from public.vueltas x where x.user_id = (select auth.uid())),
    -- El acierto por asignatura sale de los últimos seis meses, más o menos.
    'tests', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.hecho_en, x.id), '[]'::jsonb) from public.tests x where x.user_id = (select auth.uid()) and x.hecho_en >= ((leer_inicio.desde - 140)::timestamp at time zone 'Europe/Madrid')),
    'simulacros', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha, x.id), '[]'::jsonb) from public.simulacros x where x.user_id = (select auth.uid())),
    'errores', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha, x.creado_en, x.id), '[]'::jsonb) from public.errores x where x.user_id = (select auth.uid()) and (x.repaso is not null or x.fecha >= leer_inicio.desde - 140)),
    'rotaciones', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.desde, x.id), '[]'::jsonb) from public.rotaciones x where x.user_id = (select auth.uid())),
    'hitos', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha nulls last, x.creado_en, x.id), '[]'::jsonb) from public.hitos x where x.user_id = (select auth.uid())),
    'tareas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.orden, x.creado_en, x.id), '[]'::jsonb) from public.tareas x where x.user_id = (select auth.uid())),
    'notas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha, x.creado_en, x.id), '[]'::jsonb) from public.notas x where x.user_id = (select auth.uid())),
    'eventos', public.leer_eventos(leer_inicio.desde, leer_inicio.hasta)
  )
$$;

create or replace function public.sustituir_datos(datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare t text; cols text; yo uuid := (select auth.uid());
begin
  if not (select privado.acceso_usuaria()) then raise exception 'sin permiso' using errcode = '42501'; end if;
  foreach t in array array['eventos', 'categorias', 'prioridades', 'plantillas', 'pausas', 'sesiones', 'apuntes', 'asignaturas', 'vueltas', 'tests', 'simulacros', 'errores', 'rotaciones', 'hitos', 'tareas', 'notas', 'perfiles', 'ajustes'] loop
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
