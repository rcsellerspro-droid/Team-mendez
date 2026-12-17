-- TEAM MENDEZ: módulos 1.7 (biblioteca de ejercicios) y 1.8 (constructor de rutinas).
-- Reglas:
--   * Ningún ejercicio se borra físicamente: se archiva.
--   * El alumno nunca ve borradores. Solo ve versiones publicadas de sus rutinas.
--   * Publicar crea una versión inmutable; la anterior queda en el historial.
--   * Con la mensualidad vencida se bloquea solo la rutina actual (D1).

-- ---------------------------------------------------------------------------
-- 1.7 Biblioteca
-- ---------------------------------------------------------------------------
create table public.ejercicio_categorias (
  id smallint generated always as identity primary key,
  nombre text not null unique check (length(trim(nombre)) > 0),
  orden smallint not null default 100
);
create table public.grupos_musculares (
  id smallint generated always as identity primary key,
  nombre text not null unique check (length(trim(nombre)) > 0),
  orden smallint not null default 100
);
create table public.equipamientos (
  id smallint generated always as identity primary key,
  nombre text not null unique check (length(trim(nombre)) > 0),
  orden smallint not null default 100
);

insert into public.ejercicio_categorias (nombre, orden) values
  ('Máquinas', 1), ('Pesos libres', 2), ('Poleas', 3), ('Peso corporal', 4),
  ('Bandas elásticas', 5), ('Entrenamiento funcional', 6), ('Cardio', 7),
  ('Movilidad', 8), ('Calentamiento', 9), ('Pliometría', 10),
  ('Entrenamiento unilateral', 11), ('Readaptación deportiva', 12);
insert into public.grupos_musculares (nombre, orden) values
  ('Pecho', 1), ('Espalda', 2), ('Hombros', 3), ('Bíceps', 4), ('Tríceps', 5),
  ('Cuádriceps', 6), ('Isquiotibiales', 7), ('Glúteos', 8), ('Pantorrillas', 9), ('Core', 10);
insert into public.equipamientos (nombre, orden) values
  ('Barra', 1), ('Mancuernas', 2), ('Kettlebell', 3), ('Máquina', 4), ('Polea', 5),
  ('Banda elástica', 6), ('Peso corporal', 7), ('Barra de dominadas', 8), ('Banco', 9),
  ('Disco', 10), ('Balón medicinal', 11), ('Cajón', 12), ('TRX / suspensión', 13),
  ('Cuerda para saltar', 14), ('Cinta', 15), ('Bicicleta', 16), ('Remo', 17), ('Rodillo', 18),
  ('Fitball', 19), ('Landmine', 20), ('Trineo', 21);

create table public.ejercicios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  categoria_id smallint not null references public.ejercicio_categorias (id),
  musculo_principal_id smallint references public.grupos_musculares (id),
  equipamiento_id smallint references public.equipamientos (id),
  fase_excentrica text not null default '',
  fase_concentrica text not null default '',
  instrucciones text not null default '',
  errores_frecuentes text not null default '',
  respiracion text not null default '',
  indicaciones text not null default '',
  foto1_ruta text,
  foto2_ruta text,
  -- Origen y licencia de cada foto (las de banco de imágenes son de ejemplo
  -- y deben sustituirse por fotos propias).
  foto1_fuente text,
  foto2_fuente text,
  fotos_de_ejemplo boolean not null default false,
  ficha_revisada boolean not null default false,
  archivado boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  busqueda text generated always as (app.sin_acentos(nombre)) stored
);
create unique index ejercicios_nombre_unico on public.ejercicios (app.sin_acentos(nombre));
create index ejercicios_busqueda_trgm on public.ejercicios using gin (busqueda gin_trgm_ops);
create trigger ejercicios_actualizado before update on public.ejercicios
  for each row execute function app.tocar_actualizado();
create trigger auditar_ejercicios after insert or update or delete on public.ejercicios
  for each row execute function app.auditar();

create table public.ejercicio_musculos_secundarios (
  ejercicio_id uuid not null references public.ejercicios (id) on delete cascade,
  grupo_id smallint not null references public.grupos_musculares (id),
  primary key (ejercicio_id, grupo_id)
);

-- Favoritos: solo del administrador.
create table public.ejercicio_favoritos (
  ejercicio_id uuid not null references public.ejercicios (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (ejercicio_id, usuario_id)
);

alter table public.ejercicio_categorias enable row level security;
alter table public.grupos_musculares enable row level security;
alter table public.equipamientos enable row level security;
alter table public.ejercicios enable row level security;
alter table public.ejercicio_musculos_secundarios enable row level security;
alter table public.ejercicio_favoritos enable row level security;

-- Catálogos: todos los usuarios autenticados los leen (son nombres genéricos);
-- solo el admin los amplía. Nadie los borra.
create policy "leer categorias" on public.ejercicio_categorias for select to authenticated using (true);
create policy "admin amplia categorias" on public.ejercicio_categorias for insert to authenticated with check (app.es_admin_verificado());
create policy "leer grupos" on public.grupos_musculares for select to authenticated using (true);
create policy "admin amplia grupos" on public.grupos_musculares for insert to authenticated with check (app.es_admin_verificado());
create policy "leer equipamientos" on public.equipamientos for select to authenticated using (true);
create policy "admin amplia equipamientos" on public.equipamientos for insert to authenticated with check (app.es_admin_verificado());

create policy "admin lee ejercicios" on public.ejercicios for select to authenticated using (app.es_admin_verificado());
create policy "admin crea ejercicios" on public.ejercicios for insert to authenticated with check (app.es_admin_verificado());
create policy "admin edita ejercicios" on public.ejercicios for update to authenticated
  using (app.es_admin_verificado()) with check (app.es_admin_verificado());
-- Sin DELETE: se archiva.

create policy "admin gestiona secundarios" on public.ejercicio_musculos_secundarios for all to authenticated
  using (app.es_admin_verificado()) with check (app.es_admin_verificado());
create policy "admin gestiona favoritos" on public.ejercicio_favoritos for all to authenticated
  using (app.es_admin_verificado() and usuario_id = auth.uid())
  with check (app.es_admin_verificado() and usuario_id = auth.uid());

-- Fotos de ejercicios: bucket privado, servidas con enlaces temporales.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ejercicios', 'ejercicios', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "admin sube fotos de ejercicios" on storage.objects for insert to authenticated
  with check (bucket_id = 'ejercicios' and app.es_admin_verificado());
create policy "admin reemplaza fotos de ejercicios" on storage.objects for update to authenticated
  using (bucket_id = 'ejercicios' and app.es_admin_verificado());
create policy "admin borra fotos de ejercicios" on storage.objects for delete to authenticated
  using (bucket_id = 'ejercicios' and app.es_admin_verificado());
create policy "admin ve fotos de ejercicios" on storage.objects for select to authenticated
  using (bucket_id = 'ejercicios' and app.es_admin_verificado());

-- ---------------------------------------------------------------------------
-- 1.8 Rutinas
-- ---------------------------------------------------------------------------
create type public.organizacion_rutina as enum ('dias', 'sesiones', 'mixta');
create type public.estado_rutina as enum ('borrador', 'publicada', 'archivada');

-- alumno_id nulo = plantilla general.
create table public.rutinas (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid references public.alumnos (id) on delete restrict,
  nombre text not null check (length(trim(nombre)) > 0),
  organizacion public.organizacion_rutina not null default 'dias',
  estado public.estado_rutina not null default 'borrador',
  contenido jsonb not null default '{"dias": []}'::jsonb,
  cambios_sin_publicar boolean not null default true,
  version_activa_id uuid,
  origen_id uuid references public.rutinas (id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check (jsonb_typeof(contenido -> 'dias') = 'array'),
  check (alumno_id is not null or estado <> 'publicada')
);
create index rutinas_alumno on public.rutinas (alumno_id, estado);
create trigger rutinas_actualizado before update on public.rutinas
  for each row execute function app.tocar_actualizado();
create trigger auditar_rutinas after insert or update or delete on public.rutinas
  for each row execute function app.auditar();

create table public.rutina_versiones (
  id uuid primary key default gen_random_uuid(),
  rutina_id uuid not null references public.rutinas (id) on delete restrict,
  numero integer not null,
  nombre text not null,
  organizacion public.organizacion_rutina not null,
  contenido jsonb not null,
  publicada_en timestamptz not null default now(),
  publicada_por uuid default auth.uid(),
  unique (rutina_id, numero)
);
alter table public.rutinas
  add constraint rutinas_version_activa_fk foreign key (version_activa_id) references public.rutina_versiones (id);

-- Qué ejercicios usa cada versión: impide perder la referencia histórica.
create table public.rutina_version_ejercicios (
  version_id uuid not null references public.rutina_versiones (id) on delete restrict,
  ejercicio_id uuid not null references public.ejercicios (id) on delete restrict,
  primary key (version_id, ejercicio_id)
);

alter table public.rutinas enable row level security;
alter table public.rutina_versiones enable row level security;
alter table public.rutina_version_ejercicios enable row level security;

-- El alumno NO tiene política sobre public.rutinas (ahí vive el borrador).
create policy "admin lee rutinas" on public.rutinas for select to authenticated using (app.es_admin_verificado());
create policy "admin crea rutinas" on public.rutinas for insert to authenticated
  with check (app.es_admin_verificado() and estado = 'borrador' and version_activa_id is null);
-- La publicación pasa por public.publicar_rutina(); aquí solo se edita el borrador.
create policy "admin edita borrador" on public.rutinas for update to authenticated
  using (app.es_admin_verificado()) with check (app.es_admin_verificado());

create or replace function app.proteger_rutina() returns trigger
language plpgsql as $$
begin
  if current_setting('app.publicando', true) = 'si' then return new; end if;
  if new.version_activa_id is distinct from old.version_activa_id
     or (new.estado = 'publicada' and old.estado <> 'publicada')
     or new.alumno_id is distinct from old.alumno_id then
    raise exception 'Para publicar usa "Publicar para el alumno"';
  end if;
  if new.contenido is distinct from old.contenido or new.nombre is distinct from old.nombre
     or new.organizacion is distinct from old.organizacion then
    new.cambios_sin_publicar := true;
  end if;
  return new;
end $$;
create trigger rutinas_proteger before update on public.rutinas
  for each row execute function app.proteger_rutina();

create policy "admin lee versiones" on public.rutina_versiones for select to authenticated using (app.es_admin_verificado());
create policy "admin lee uso de ejercicios" on public.rutina_version_ejercicios for select to authenticated using (app.es_admin_verificado());

-- Qué versiones puede ver el alumno: las de sus rutinas; la actual solo si
-- su mensualidad no está vencida (D1).
create or replace function app.alumno_ve_version(p_version uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.rutina_versiones v
    join public.rutinas r on r.id = v.rutina_id
    join public.alumnos a on a.id = r.alumno_id
    where v.id = p_version
      and a.usuario_id = auth.uid()
      and not (
        r.estado = 'publicada' and r.version_activa_id = v.id
        and app.rutina_bloqueada(a.id)
      )
  )
$$;
create policy "alumno ve sus versiones" on public.rutina_versiones for select to authenticated
  using (app.alumno_ve_version(id));

-- El alumno lee la ficha de los ejercicios que aparecen en versiones que puede ver.
create or replace function app.alumno_ve_ejercicio(p_ejercicio uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rutina_version_ejercicios rve
    where rve.ejercicio_id = p_ejercicio and app.alumno_ve_version(rve.version_id)
  )
$$;
grant execute on function app.alumno_ve_ejercicio(uuid) to authenticated;
create policy "alumno ve ejercicios de su rutina" on public.ejercicios for select to authenticated
  using (app.alumno_ve_ejercicio(id));

-- Resumen para el portal: sin borradores ni contenido, solo lo publicado.
create or replace function public.mis_rutinas()
returns table (
  rutina_id uuid, version_id uuid, numero integer, nombre text,
  publicada_en timestamptz, es_actual boolean, bloqueada boolean
)
language sql stable security definer set search_path = '' as $$
  select r.id, v.id, v.numero, v.nombre, v.publicada_en,
         (r.estado = 'publicada' and r.version_activa_id = v.id),
         (r.estado = 'publicada' and r.version_activa_id = v.id and app.rutina_bloqueada(a.id))
  from public.rutinas r
  join public.alumnos a on a.id = r.alumno_id and a.usuario_id = auth.uid()
  join public.rutina_versiones v on v.rutina_id = r.id
  order by (r.estado = 'publicada' and r.version_activa_id = v.id) desc, v.publicada_en desc
$$;
revoke all on function public.mis_rutinas() from public, anon;
grant execute on function public.mis_rutinas() to authenticated;

-- Notificaciones (base del módulo 1.10).
create table public.notificaciones (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null,
  titulo text not null,
  enlace text,
  creada_en timestamptz not null default now(),
  leida_en timestamptz
);
create index notificaciones_usuario on public.notificaciones (usuario_id, creada_en desc);
alter table public.notificaciones enable row level security;
create policy "ver mis notificaciones" on public.notificaciones for select to authenticated using (usuario_id = auth.uid());
create or replace function public.marcar_notificaciones_leidas() returns void
language sql security definer set search_path = '' as $$
  update public.notificaciones set leida_en = now() where usuario_id = auth.uid() and leida_en is null
$$;
revoke all on function public.marcar_notificaciones_leidas() from public, anon;
grant execute on function public.marcar_notificaciones_leidas() to authenticated;

-- Publicar: crea una versión inmutable, la activa, archiva otras rutinas
-- publicadas del mismo alumno (la nueva las sustituye) y notifica.
create or replace function public.publicar_rutina(p_rutina uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r public.rutinas;
  n integer;
  v uuid;
  usuario uuid;
  ejercicios_usados uuid[];
  faltantes integer;
begin
  perform app.exigir_admin_verificado();
  select * into r from public.rutinas where id = p_rutina for update;
  if not found then raise exception 'Rutina no encontrada'; end if;
  if r.alumno_id is null then raise exception 'Las plantillas no se publican: asígnala a un alumno'; end if;
  if r.estado = 'archivada' then raise exception 'La rutina está archivada'; end if;
  if r.estado = 'publicada' and not r.cambios_sin_publicar then
    raise exception 'No hay cambios para publicar';
  end if;

  select coalesce(array_agg(distinct (it ->> 'ejercicio_id')::uuid), '{}') into ejercicios_usados
  from jsonb_array_elements(r.contenido -> 'dias') d,
       lateral jsonb_each(coalesce(d -> 'secciones', '{}'::jsonb)) s,
       lateral jsonb_array_elements(s.value) g,
       lateral jsonb_array_elements(g -> 'items') it;
  if cardinality(ejercicios_usados) = 0 then
    raise exception 'La rutina no tiene ejercicios';
  end if;
  select count(*) into faltantes from unnest(ejercicios_usados) e
  where not exists (select 1 from public.ejercicios x where x.id = e);
  if faltantes > 0 then raise exception 'La rutina usa ejercicios que no existen'; end if;

  select coalesce(max(numero), 0) + 1 into n from public.rutina_versiones where rutina_id = r.id;
  insert into public.rutina_versiones (rutina_id, numero, nombre, organizacion, contenido)
  values (r.id, n, r.nombre, r.organizacion, r.contenido) returning id into v;
  insert into public.rutina_version_ejercicios (version_id, ejercicio_id)
  select v, unnest(ejercicios_usados);

  perform set_config('app.publicando', 'si', true);
  update public.rutinas set estado = 'archivada'
    where alumno_id = r.alumno_id and id <> r.id and estado = 'publicada';
  update public.rutinas set estado = 'publicada', version_activa_id = v, cambios_sin_publicar = false
    where id = r.id;
  perform set_config('app.publicando', 'no', true);

  select usuario_id into usuario from public.alumnos where id = r.alumno_id;
  if usuario is not null then
    insert into public.notificaciones (usuario_id, tipo, titulo, enlace)
    values (usuario,
            case when n = 1 then 'rutina_nueva' else 'rutina_actualizada' end,
            case when n = 1 then 'Tienes una rutina nueva' else 'Tu rutina fue actualizada' end,
            '/portal/rutina');
  end if;
  return v;
end $$;

-- Copiar una rutina o plantilla a uno o varios alumnos (o como plantilla).
-- Cada copia es un borrador independiente; el original no cambia.
create or replace function public.copiar_rutina(p_origen uuid, p_alumnos uuid[], p_nombre text default null)
returns setof uuid
language plpgsql security definer set search_path = '' as $$
declare
  o public.rutinas;
  dest uuid;
  nuevo uuid;
begin
  perform app.exigir_admin_verificado();
  select * into o from public.rutinas where id = p_origen;
  if not found then raise exception 'Rutina no encontrada'; end if;
  if p_alumnos is null or cardinality(p_alumnos) = 0 then
    -- Copia como plantilla general.
    insert into public.rutinas (alumno_id, nombre, organizacion, contenido, origen_id)
    values (null, coalesce(nullif(trim(p_nombre), ''), o.nombre || ' (copia)'), o.organizacion, o.contenido, o.id)
    returning id into nuevo;
    return next nuevo;
    return;
  end if;
  foreach dest in array p_alumnos loop
    if not exists (select 1 from public.alumnos where id = dest) then
      raise exception 'Alumno no encontrado';
    end if;
    insert into public.rutinas (alumno_id, nombre, organizacion, contenido, origen_id)
    values (dest, coalesce(nullif(trim(p_nombre), ''), o.nombre), o.organizacion, o.contenido, o.id)
    returning id into nuevo;
    return next nuevo;
  end loop;
end $$;

create or replace function public.archivar_rutina(p_rutina uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.exigir_admin_verificado();
  perform set_config('app.publicando', 'si', true);
  update public.rutinas set estado = 'archivada' where id = p_rutina and estado <> 'archivada';
  perform set_config('app.publicando', 'no', true);
  if not found then raise exception 'Rutina no encontrada o ya archivada'; end if;
end $$;

-- Volver a editar una versión publicada anterior: la copia al borrador.
create or replace function public.restaurar_version_en_borrador(p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.rutina_versiones;
begin
  perform app.exigir_admin_verificado();
  select * into v from public.rutina_versiones where id = p_version;
  if not found then raise exception 'Versión no encontrada'; end if;
  update public.rutinas set contenido = v.contenido, nombre = v.nombre, organizacion = v.organizacion
  where id = v.rutina_id;
end $$;

revoke all on function public.publicar_rutina(uuid) from public, anon;
revoke all on function public.copiar_rutina(uuid, uuid[], text) from public, anon;
revoke all on function public.archivar_rutina(uuid) from public, anon;
revoke all on function public.restaurar_version_en_borrador(uuid) from public, anon;
grant execute on function public.publicar_rutina(uuid), public.copiar_rutina(uuid, uuid[], text),
  public.archivar_rutina(uuid), public.restaurar_version_en_borrador(uuid) to authenticated;
grant execute on function app.alumno_ve_version(uuid), app.rutina_bloqueada(uuid) to authenticated;
