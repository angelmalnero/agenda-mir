-- Agenda: eventos, repeticiones, prioridades, plantillas y pausas.
-- Los id los crea el dispositivo, para poder trabajar sin conexión. La clave incluye a la dueña:
-- nadie puede saber si un id existe en la agenda de otra persona.

alter table public.ajustes
  add column dormir time not null default '23:30',
  add column despertar time not null default '07:30',
  add column comidas jsonb not null default '[{"nombre":"Comida","inicio":"14:30","minutos":45},{"nombre":"Cena","inicio":"21:00","minutos":30}]'
    check (jsonb_typeof(comidas) = 'array' and jsonb_array_length(comidas) <= 6),
  add column margen smallint not null default 0 check (margen between 0 and 60),
  add column dias_libres smallint[] not null default '{7}' check (dias_libres <@ array[1,2,3,4,5,6,7]::smallint[]);

create table public.categorias (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  nombre text not null check (char_length(nombre) between 1 and 30),
  color text not null check (char_length(color) <= 20),
  icono text not null check (char_length(icono) <= 20),
  esfuerzo smallint not null check (esfuerzo between 1 and 5),
  movible boolean not null,
  minutos smallint not null check (minutos between 5 and 1440),
  orden smallint not null,
  oculta boolean not null default false,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.eventos (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  titulo text not null check (char_length(titulo) between 1 and 200),
  categoria text not null check (char_length(categoria) <= 40),
  inicio timestamptz not null,
  minutos integer not null check (minutos between 5 and 10080),
  zona text not null default 'Europe/Madrid' check (zona = 'Europe/Madrid'),
  regla text check (char_length(regla) <= 200),
  hasta date,
  excepciones date[] not null default '{}' check (cardinality(excepciones) <= 1000),
  serie_id uuid,
  fecha_original date,
  plantilla_id uuid,
  lugar text check (char_length(lugar) <= 200),
  con text check (char_length(con) <= 200),
  viaje smallint not null default 0 check (viaje between 0 and 600),
  notas text check (char_length(notas) <= 5000),
  esfuerzo smallint check (esfuerzo between 1 and 5),
  movible boolean,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, serie_id) references public.eventos (user_id, id) on delete cascade deferrable initially deferred
);
create index eventos_sueltos on public.eventos (user_id, inicio) where regla is null;
create index eventos_series on public.eventos (user_id, inicio) where regla is not null;
create index eventos_de_serie on public.eventos (user_id, serie_id) where serie_id is not null;

create table public.prioridades (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  fecha date not null,
  texto text not null check (char_length(texto) between 1 and 200),
  hecha boolean not null default false,
  orden smallint not null default 0,
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);
create index prioridades_fecha on public.prioridades (user_id, fecha);

create table public.plantillas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 60),
  bloques jsonb not null default '[]' check (jsonb_typeof(bloques) = 'array' and jsonb_array_length(bloques) <= 100),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.pausas (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  nombre text not null check (char_length(nombre) between 1 and 60),
  desde date not null,
  hasta date not null check (hasta >= desde),
  categorias text[] not null check (cardinality(categorias) <= 50),
  version integer not null default 1,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  primary key (user_id, id)
);

-- Envíos ya guardados. Si se corta la red y el dispositivo repite uno, no se aplica dos veces.
create table public.envios (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  creado_en timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['categorias', 'eventos', 'prioridades', 'plantillas', 'pausas', 'envios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy leer on public.%I for select to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy crear on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy editar on public.%I for update to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria())) with check (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    execute format('create policy borrar on public.%I for delete to authenticated using (user_id = (select auth.uid()) and (select privado.acceso_usuaria()))', t);
    if t <> 'envios' then
      execute format('create trigger marcar_cambio before update on public.%I for each row execute function privado.marcar_cambio()', t);
    end if;
  end loop;
end
$$;

-- ---------------------------------------------------------------- leer
create function privado.limpia(fila jsonb) returns jsonb
language sql immutable security invoker set search_path = ''
as $$ select fila - array['user_id', 'creado_en', 'actualizado_en'] $$;
grant execute on function privado.limpia(jsonb) to authenticated;

-- Eventos que tocan un intervalo: los sueltos (con una semana de margen, lo que dura el más largo) y las series vivas.
create function public.leer_eventos(desde date, hasta date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(privado.limpia(to_jsonb(e)) order by e.inicio, e.id), '[]'::jsonb)
  from public.eventos e
  where e.user_id = (select auth.uid())
    and e.inicio < ((leer_eventos.hasta + 1)::timestamp at time zone 'Europe/Madrid')
    and ((e.regla is null and e.inicio >= ((leer_eventos.desde - 8)::timestamp at time zone 'Europe/Madrid'))
      or (e.regla is not null and (e.hasta is null or e.hasta >= leer_eventos.desde - 8)))
$$;

-- Todo lo de la pantalla Hoy, en una sola consulta.
create function public.leer_inicio(desde date, hasta date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'perfil', (select jsonb_build_object('apodo', p.apodo, 'etapa', p.etapa, 'tour_visto_en', p.tour_visto_en) from public.perfiles p where p.user_id = (select auth.uid())),
    'ajustes', (select privado.limpia(to_jsonb(a)) - 'version' from public.ajustes a where a.user_id = (select auth.uid())),
    'categorias', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(c))), '[]'::jsonb) from public.categorias c where c.user_id = (select auth.uid())),
    'prioridades', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.orden, p.id), '[]'::jsonb) from public.prioridades p where p.user_id = (select auth.uid()) and p.fecha between leer_inicio.desde and leer_inicio.hasta),
    'plantillas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.creado_en, p.id), '[]'::jsonb) from public.plantillas p where p.user_id = (select auth.uid())),
    'pausas', (select coalesce(jsonb_agg(privado.limpia(to_jsonb(p)) order by p.desde, p.id), '[]'::jsonb) from public.pausas p where p.user_id = (select auth.uid())),
    'eventos', public.leer_eventos(leer_inicio.desde, leer_inicio.hasta)
  )
$$;

-- ---------------------------------------------------------------- guardar
-- Las columnas que puede cambiar cada tabla. Lo que no está aquí no se puede guardar.
create function privado.columnas(tabla text) returns text
language sql immutable security invoker set search_path = ''
as $$
  select case tabla
    when 'ajustes' then 'tema, guardia_desde, guardia_hasta, tamano_texto, mostrar_fonen, dormir, despertar, comidas, margen, dias_libres'
    when 'perfiles' then 'apodo, etapa, tour_visto_en'
    when 'categorias' then 'nombre, color, icono, esfuerzo, movible, minutos, orden, oculta'
    when 'eventos' then 'titulo, categoria, inicio, minutos, zona, regla, hasta, excepciones, serie_id, fecha_original, plantilla_id, lugar, con, viaje, notas, esfuerzo, movible'
    when 'prioridades' then 'fecha, texto, hecha, orden'
    when 'plantillas' then 'nombre, bloques'
    when 'pausas' then 'nombre, desde, hasta, categorias'
  end
$$;
grant execute on function privado.columnas(text) to authenticated;

-- Un envío se guarda entero o no se guarda. Si alguna fila cambió en otro dispositivo, no toca nada
-- y devuelve cómo está ahora, para que ella elija.
create function public.guardar_cambios(envio uuid, cambios jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  c jsonb; datos jsonb; tabla text; fila text; v integer; n integer; cols text; actual jsonb;
  choques jsonb := '[]'; guardadas jsonb := '[]';
  yo uuid := (select auth.uid());
begin
  begin
    insert into public.envios (user_id, id) values (yo, envio) on conflict do nothing;
    get diagnostics n = row_count;
    if n = 0 then
      -- Repetido: ya está hecho, solo hay que decir cómo quedó.
      for c in select * from jsonb_array_elements(cambios) loop
        tabla := c ->> 'tabla';
        if tabla in ('ajustes', 'perfiles') or privado.columnas(tabla) is null then continue; end if;
        fila := coalesce(c -> 'datos' ->> 'id', c ->> 'id');
        execute format('select privado.limpia(to_jsonb(t)) from public.%I t where t.user_id = $1 and t.id::text = $2', tabla) into actual using yo, fila;
        guardadas := guardadas || jsonb_build_object('tabla', tabla, 'id', fila, 'fila', actual);
      end loop;
      return jsonb_build_object('choques', choques, 'filas', guardadas);
    end if;
    delete from public.envios e where e.user_id = yo and e.creado_en < now() - interval '60 days';

    for c in select * from jsonb_array_elements(cambios) loop
      tabla := c ->> 'tabla';
      datos := c -> 'datos';
      cols := privado.columnas(tabla);
      if cols is null then raise exception 'tabla desconocida' using errcode = '22023'; end if;
      if tabla in ('ajustes', 'perfiles') then
        execute format('insert into public.%I (user_id) values ($1) on conflict do nothing', tabla) using yo;
        execute format('update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(t, $2) r) where t.user_id = $1', tabla, cols, 'r.' || replace(cols, ', ', ', r.')) using yo, datos;
        continue;
      end if;
      fila := coalesce(datos ->> 'id', c ->> 'id');
      v := coalesce(datos ->> 'version', c ->> 'version')::integer;
      actual := null;

      if c ->> 'tipo' = 'borrar' then
        execute format('delete from public.%I t where t.user_id = $1 and t.id::text = $2 and t.version = $3', tabla) using yo, fila, v;
        get diagnostics n = row_count;
        if n = 0 then
          execute format('select privado.limpia(to_jsonb(t)) from public.%I t where t.user_id = $1 and t.id::text = $2', tabla) into actual using yo, fila;
          -- Borrar algo que ya no está no es un problema.
          if actual is not null then choques := choques || jsonb_build_object('tabla', tabla, 'id', fila, 'fila', actual); end if;
        end if;
        guardadas := guardadas || jsonb_build_object('tabla', tabla, 'id', fila, 'fila', null);
        continue;
      end if;

      if v = 0 then
        execute format('insert into public.%1$I (user_id, id, %2$s) select $1, r.id, %3$s from jsonb_populate_record(null::public.%1$I, $2) r
          on conflict do nothing returning privado.limpia(to_jsonb(%1$I))', tabla, cols, 'r.' || replace(cols, ', ', ', r.')) into actual using yo, datos;
      else
        execute format('update public.%1$I t set (%2$s) = (select %3$s from jsonb_populate_record(null::public.%1$I, $2) r)
          where t.user_id = $1 and t.id::text = $3 and t.version = $4 returning privado.limpia(to_jsonb(t))', tabla, cols, 'r.' || replace(cols, ', ', ', r.')) into actual using yo, datos, fila, v;
      end if;
      if actual is null then
        execute format('select privado.limpia(to_jsonb(t)) from public.%I t where t.user_id = $1 and t.id::text = $2', tabla) into actual using yo, fila;
        choques := choques || jsonb_build_object('tabla', tabla, 'id', fila, 'fila', actual);
      else
        guardadas := guardadas || jsonb_build_object('tabla', tabla, 'id', fila, 'fila', actual);
      end if;
    end loop;
    if jsonb_array_length(choques) > 0 then raise exception 'choque' using errcode = 'AG409'; end if;
  exception when sqlstate 'AG409' then
    return jsonb_build_object('choques', choques, 'filas', '[]'::jsonb);
  end;
  return jsonb_build_object('choques', choques, 'filas', guardadas);
end
$$;

revoke all on function public.leer_eventos(date, date), public.leer_inicio(date, date), public.guardar_cambios(uuid, jsonb) from public, anon;
grant execute on function public.leer_eventos(date, date), public.leer_inicio(date, date), public.guardar_cambios(uuid, jsonb) to authenticated;
