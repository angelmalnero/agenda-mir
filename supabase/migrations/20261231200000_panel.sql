-- Panel de Hoy, personalización, listas, hábitos, ánimo y mensajes.

-- Cada pantalla guarda su propia distribución: [{w: 'netas', t: 'M'}]. Sin valor, la original.
alter table public.ajustes
  add column panel_movil jsonb check (jsonb_typeof(panel_movil) = 'array' and jsonb_array_length(panel_movil) <= 40),
  add column panel_tablet jsonb check (jsonb_typeof(panel_tablet) = 'array' and jsonb_array_length(panel_tablet) <= 40),
  add column panel_pc jsonb check (jsonb_typeof(panel_pc) = 'array' and jsonb_array_length(panel_pc) <= 40),
  add column densidad text not null default 'normal' check (densidad in ('normal', 'compacta')),
  add column frase text check (char_length(frase) between 1 and 80),
  -- Ya reducida en el dispositivo, como data URL.
  add column foto text check (char_length(foto) <= 80000 and foto ~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+$'),
  add column ocultas text[] not null default '{}' check (cardinality(ocultas) <= 10);
alter table public.perfiles add column nota_rapida text check (char_length(nota_rapida) between 1 and 2000);

create table public.pendientes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  lista text not null check (lista in ('compra', 'recados')),
  texto text not null check (char_length(texto) between 1 and 200),
  hecho boolean not null default false,
  orden integer not null default 0,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.habitos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 60),
  -- Días en los que toca: 1 es lunes.
  dias smallint[] not null default '{1,2,3,4,5,6,7}' check (cardinality(dias) between 1 and 7 and 0 < all (dias) and 8 > all (dias)),
  hechas date[] not null default '{}' check (cardinality(hechas) <= 800),
  orden integer not null default 0,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.animos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  fecha date not null,
  valor smallint not null check (valor between 1 and 5),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
-- Las veces de un evento que se han cumplido, como ir al gimnasio.
create table public.hechos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  evento_id uuid not null,
  fecha date not null,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['pendientes', 'habitos', 'animos', 'hechos'] loop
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

-- ---------------------------------------------------------------- mensajes
-- Los escribe Administración. Para quien los recibe no existen hasta que llega su momento: lo decide la
-- política de lectura, así que ninguna consulta, recuento o exportación los puede enseñar antes.
create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  para uuid not null references auth.users (id) on delete cascade,
  de uuid default auth.uid() references auth.users (id) on delete set null,
  texto text not null check (char_length(texto) between 1 and 2000),
  cuando text not null check (cuando in ('dia', 'examen', 'vuelta', 'simulacro', 'tfg')),
  fecha date,
  hora time,
  vuelta smallint check (vuelta between 1 and 12),
  abierto_en timestamptz,
  creado_en timestamptz not null default now(),
  check ((cuando = 'dia') = (fecha is not null)),
  check ((cuando in ('dia', 'examen')) = (hora is not null)),
  check ((cuando = 'vuelta') = (vuelta is not null))
);
create index mensajes_para on public.mensajes (para);
create index mensajes_de on public.mensajes (de);

-- Se ejecuta con los permisos de quien pregunta: solo mira datos de su propia cuenta.
create function privado.ha_llegado(m public.mensajes) returns boolean
language sql stable security invoker set search_path = ''
as $$
  select m.abierto_en is not null or coalesce(case m.cuando
    when 'dia' then now() >= (m.fecha + m.hora) at time zone 'Europe/Madrid'
    when 'examen' then (select now() >= (p.examen + m.hora) at time zone 'Europe/Madrid' from public.perfiles p where p.user_id = m.para)
    when 'vuelta' then exists (select 1 from public.asignaturas a where a.user_id = m.para and a.temas <> '[]'::jsonb)
      and not exists (select 1 from public.asignaturas a, jsonb_array_elements(a.temas) t where a.user_id = m.para and (t -> 'vistas' -> m.vuelta::text) is null)
    when 'simulacro' then exists (select 1 from public.simulacros s where s.user_id = m.para and s.cerrado)
    when 'tfg' then exists (select 1 from public.hitos h where h.user_id = m.para) and not exists (select 1 from public.hitos h where h.user_id = m.para and not h.hecho)
  end, false)
$$;
grant execute on function privado.ha_llegado(public.mensajes) to authenticated;

-- Quien lo recibe solo puede abrirlo, y quien lo escribe no puede marcarlo como abierto ni cambiar de quién es.
create function privado.al_cambiar_mensaje() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if (select privado.acceso_usuaria()) then
    new := old;
    new.abierto_en := coalesce(old.abierto_en, now());
  else
    new.id := old.id; new.para := old.para; new.creado_en := old.creado_en; new.abierto_en := old.abierto_en;
  end if;
  return new;
end
$$;
create trigger al_cambiar_mensaje before update on public.mensajes for each row execute function privado.al_cambiar_mensaje();

alter table public.mensajes enable row level security;
revoke all on public.mensajes from anon, authenticated;
grant select, insert, update, delete on public.mensajes to authenticated;
create policy leer on public.mensajes for select to authenticated using (
  (select privado.acceso_admin()) or (para = (select auth.uid()) and (select privado.acceso_usuaria()) and privado.ha_llegado(mensajes)));
create policy crear on public.mensajes for insert to authenticated with check ((select privado.acceso_admin()) and de = (select auth.uid()) and abierto_en is null);
create policy editar on public.mensajes for update to authenticated
  using (((select privado.acceso_admin()) and abierto_en is null) or (para = (select auth.uid()) and (select privado.acceso_usuaria()) and privado.ha_llegado(mensajes)))
  with check ((select privado.acceso_admin()) or (para = (select auth.uid()) and (select privado.acceso_usuaria())));
-- Al borrar todos sus datos se van también los que ya había abierto.
create policy borrar on public.mensajes for delete to authenticated using (
  abierto_en is null and (select privado.acceso_admin()) or abierto_en is not null and para = (select auth.uid()) and (select privado.acceso_usuaria()));

alter table public.registro_admin drop constraint registro_admin_accion_check;
alter table public.registro_admin add constraint registro_admin_accion_check
  check (accion in ('crear_cuenta', 'desactivar_cuenta', 'activar_cuenta', 'contrasena_temporal', 'guardar_mensaje', 'borrar_mensaje'));

create or replace function privado.columnas(tabla text) returns text
language sql immutable security invoker set search_path = ''
as $$
  select case tabla
    when 'ajustes' then 'tema, guardia_desde, guardia_hasta, tamano_texto, mostrar_fonen, dormir, despertar, comidas, margen, dias_libres, ritmo, sonido, vibracion, pantalla_encendida, intervalos, examen_preguntas, examen_reserva, examen_minutos, fallos_restan, panel_movil, panel_tablet, panel_pc, densidad, frase, foto, ocultas'
    when 'perfiles' then 'apodo, etapa, tour_visto_en, examen, bienvenida_en, consejos, vuelta, tfg_titulo, tfg_tutor, nota_rapida'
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
    when 'pendientes' then 'lista, texto, hecho, orden'
    when 'habitos' then 'nombre, dias, hechas, orden'
    when 'animos' then 'fecha, valor'
    when 'hechos' then 'evento_id, fecha'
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
    'pendientes', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.orden, x.creado_en, x.id), '[]'::jsonb) from public.pendientes x where x.user_id = (select auth.uid())),
    'habitos', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.orden, x.creado_en, x.id), '[]'::jsonb) from public.habitos x where x.user_id = (select auth.uid())),
    'animos', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha, x.id), '[]'::jsonb) from public.animos x where x.user_id = (select auth.uid()) and x.fecha >= leer_inicio.desde - 140),
    'hechos', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(x)) order by x.fecha, x.id), '[]'::jsonb) from public.hechos x where x.user_id = (select auth.uid()) and x.fecha >= leer_inicio.desde),
    'mensajes', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'texto', x.texto, 'abierto_en', x.abierto_en) order by x.abierto_en desc nulls first, x.creado_en), '[]'::jsonb) from public.mensajes x where x.para = (select auth.uid())),
    'eventos', public.leer_eventos(leer_inicio.desde, leer_inicio.hasta)
  )
$$;

-- En su archivo solo van los mensajes que ya ha abierto.
create or replace function public.exportar_datos() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select i || jsonb_build_object('mensajes', (select coalesce(jsonb_agg(m), '[]'::jsonb) from jsonb_array_elements(i -> 'mensajes') m where m ->> 'abierto_en' is not null))
  from public.leer_inicio('1900-01-01', '9999-12-30') i
$$;

create or replace function public.sustituir_datos(datos jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare t text; cols text; yo uuid := (select auth.uid());
begin
  if not (select privado.acceso_usuaria()) then raise exception 'sin permiso' using errcode = '42501'; end if;
  foreach t in array array['eventos', 'categorias', 'prioridades', 'plantillas', 'pausas', 'sesiones', 'apuntes', 'asignaturas', 'vueltas', 'tests', 'simulacros', 'errores', 'rotaciones', 'hitos', 'tareas', 'notas', 'pendientes', 'habitos', 'animos', 'hechos', 'perfiles', 'ajustes'] loop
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
  if datos = '{}'::jsonb then delete from public.mensajes where para = yo; end if;
end
$$;
