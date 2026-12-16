-- TEAM MENDEZ: identidad, roles, alumnos, invitaciones, consentimiento,
-- mensualidad básica y auditoría.
-- Regla: los permisos se aplican aquí (RLS), no solo en la interfaz.

create extension if not exists pg_trgm;
create extension if not exists unaccent;

create schema if not exists app;
grant usage on schema app to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.rol_usuario as enum ('admin', 'alumno');
create type public.sexo as enum ('M', 'F');
create type public.plan_entrenamiento as enum ('LUN_VIE', 'LUN_MIE_VIE');
create type public.estado_mensualidad as enum ('activa', 'proxima_a_vencer', 'vencida', 'inactiva', 'sin_periodo');

-- ---------------------------------------------------------------------------
-- Funciones auxiliares de seguridad
-- ---------------------------------------------------------------------------
create or replace function app.hoy_la_paz() returns date
language sql stable as $$
  select (now() at time zone 'America/La_Paz')::date
$$;

-- unaccent inmutable para índices de búsqueda
create or replace function app.sin_acentos(texto text) returns text
language sql immutable parallel safe as $$
  select lower(public.unaccent('public.unaccent'::regdictionary, coalesce(texto, '')))
$$;

-- ---------------------------------------------------------------------------
-- Perfiles (1 por usuario de auth)
-- ---------------------------------------------------------------------------
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete restrict,
  rol public.rol_usuario not null,
  creado_en timestamptz not null default now()
);
alter table public.perfiles enable row level security;

create or replace function app.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = auth.uid() and p.rol = 'admin'
  )
$$;

-- Admin con segundo factor verificado en esta sesión (AAL2).
create or replace function app.es_admin_verificado() returns boolean
language sql stable security definer set search_path = '' as $$
  select app.es_admin() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

create policy "perfil propio" on public.perfiles
  for select to authenticated using (id = auth.uid());
create policy "admin lee perfiles" on public.perfiles
  for select to authenticated using (app.es_admin_verificado());

-- ---------------------------------------------------------------------------
-- Alumnos
-- ---------------------------------------------------------------------------
create table public.alumnos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid unique references auth.users (id) on delete restrict,
  nombres text not null check (length(trim(nombres)) > 0),
  apellidos text not null check (length(trim(apellidos)) > 0),
  fecha_nacimiento date not null,
  sexo public.sexo not null,
  whatsapp text not null check (whatsapp ~ '^\+?[0-9 ]{7,20}$'),
  email text not null,
  plan public.plan_entrenamiento not null,
  objetivo text not null default '',
  inactivo boolean not null default false,
  foto_perfil_ruta text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  busqueda text generated always as (app.sin_acentos(nombres || ' ' || apellidos)) stored
);
create unique index alumnos_email_unico on public.alumnos (lower(email));
create index alumnos_busqueda_trgm on public.alumnos using gin (busqueda gin_trgm_ops);
alter table public.alumnos enable row level security;

create policy "alumno ve su ficha" on public.alumnos
  for select to authenticated using (usuario_id = auth.uid());
create policy "admin lee alumnos" on public.alumnos
  for select to authenticated using (app.es_admin_verificado());
create policy "admin crea alumnos" on public.alumnos
  for insert to authenticated with check (app.es_admin_verificado());
create policy "admin edita alumnos" on public.alumnos
  for update to authenticated using (app.es_admin_verificado()) with check (app.es_admin_verificado());
-- Sin política de DELETE: nadie borra alumnos.

-- Datos financieros separados: el alumno no tiene ninguna política aquí.
create table public.precios_alumno (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  precio_mensual_bs numeric(10, 2) not null check (precio_mensual_bs > 0),
  vigente_desde date not null,
  creado_en timestamptz not null default now()
);
alter table public.precios_alumno enable row level security;
create policy "admin gestiona precios" on public.precios_alumno
  for all to authenticated using (app.es_admin_verificado()) with check (app.es_admin_verificado());

-- ---------------------------------------------------------------------------
-- Mensualidades (base; reposiciones y correcciones llegan en el módulo 1.3)
-- Ambos extremos son días activos.
-- ---------------------------------------------------------------------------
create table public.periodos_mensualidad (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  fecha_inicio date not null,
  fecha_vencimiento date not null,
  creado_en timestamptz not null default now(),
  check (fecha_vencimiento >= fecha_inicio)
);
create index periodos_alumno on public.periodos_mensualidad (alumno_id, fecha_vencimiento desc);
alter table public.periodos_mensualidad enable row level security;
create policy "admin gestiona periodos" on public.periodos_mensualidad
  for all to authenticated using (app.es_admin_verificado()) with check (app.es_admin_verificado());

-- Estado calculado, nunca guardado a mano.
create or replace function app.estado_mensualidad(
  p_inactivo boolean, p_vencimiento date, p_hoy date
) returns public.estado_mensualidad
language sql immutable as $$
  select case
    when p_inactivo then 'inactiva'::public.estado_mensualidad
    when p_vencimiento is null then 'sin_periodo'
    when p_hoy > p_vencimiento then 'vencida'
    when p_vencimiento - p_hoy <= 3 then 'proxima_a_vencer'
    else 'activa'
  end
$$;

create or replace view public.v_alumnos_admin
with (security_invoker = true) as
select
  a.id, a.nombres, a.apellidos, a.email, a.whatsapp, a.plan, a.sexo,
  a.fecha_nacimiento, a.objetivo, a.inactivo, a.foto_perfil_ruta,
  a.usuario_id, a.creado_en, a.busqueda,
  p.fecha_inicio, p.fecha_vencimiento,
  app.estado_mensualidad(a.inactivo, p.fecha_vencimiento, app.hoy_la_paz()) as estado
from public.alumnos a
left join lateral (
  select fecha_inicio, fecha_vencimiento
  from public.periodos_mensualidad pm
  where pm.alumno_id = a.id
  order by pm.fecha_vencimiento desc
  limit 1
) p on true;

-- ---------------------------------------------------------------------------
-- Invitaciones (solo se guarda el hash del token)
-- ---------------------------------------------------------------------------
create table public.invitaciones (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  token_hash text not null unique,
  expira_en timestamptz not null,
  usada_en timestamptz,
  revocada_en timestamptz,
  creada_por uuid not null references auth.users (id),
  creada_en timestamptz not null default now()
);
alter table public.invitaciones enable row level security;
create policy "admin gestiona invitaciones" on public.invitaciones
  for all to authenticated using (app.es_admin_verificado()) with check (app.es_admin_verificado());

-- ---------------------------------------------------------------------------
-- Consentimiento versionado
-- ---------------------------------------------------------------------------
create table public.versiones_consentimiento (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  contenido text not null,
  publicada_en timestamptz not null default now()
);
alter table public.versiones_consentimiento enable row level security;
create policy "todos leen versiones" on public.versiones_consentimiento
  for select to anon, authenticated using (true);

create table public.consentimientos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete restrict,
  version_id uuid not null references public.versiones_consentimiento (id),
  aceptado_en timestamptz not null default now()
);
alter table public.consentimientos enable row level security;
create policy "propio consentimiento" on public.consentimientos
  for select to authenticated using (usuario_id = auth.uid());
create policy "admin lee consentimientos" on public.consentimientos
  for select to authenticated using (app.es_admin_verificado());

-- ---------------------------------------------------------------------------
-- Auditoría automática
-- ---------------------------------------------------------------------------
create table public.auditoria (
  id bigint generated always as identity primary key,
  ocurrido_en timestamptz not null default now(),
  actor_id uuid,
  tabla text not null,
  registro_id text,
  accion text not null,
  antes jsonb,
  despues jsonb
);
alter table public.auditoria enable row level security;
create policy "admin lee auditoria" on public.auditoria
  for select to authenticated using (app.es_admin_verificado());

create or replace function app.auditar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.auditoria (actor_id, tabla, registro_id, accion, antes, despues)
  values (
    auth.uid(),
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id', null),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger auditar_alumnos after insert or update or delete on public.alumnos
  for each row execute function app.auditar();
create trigger auditar_precios after insert or update or delete on public.precios_alumno
  for each row execute function app.auditar();
create trigger auditar_periodos after insert or update or delete on public.periodos_mensualidad
  for each row execute function app.auditar();
create trigger auditar_invitaciones after insert or update or delete on public.invitaciones
  for each row execute function app.auditar();

create or replace function app.tocar_actualizado() returns trigger
language plpgsql as $$
begin new.actualizado_en = now(); return new; end $$;
create trigger alumnos_actualizado before update on public.alumnos
  for each row execute function app.tocar_actualizado();

-- ---------------------------------------------------------------------------
-- Acciones permitidas al alumno (únicas escrituras del rol alumno)
-- ---------------------------------------------------------------------------
create or replace function public.actualizar_mi_whatsapp(p_whatsapp text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_whatsapp !~ '^\+?[0-9 ]{7,20}$' then
    raise exception 'Número de WhatsApp no válido';
  end if;
  update public.alumnos set whatsapp = p_whatsapp where usuario_id = auth.uid();
  if not found then raise exception 'Sin ficha de alumno'; end if;
end $$;
revoke all on function public.actualizar_mi_whatsapp(text) from public, anon;
grant execute on function public.actualizar_mi_whatsapp(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Sesiones activas del propio usuario
-- ---------------------------------------------------------------------------
create or replace function public.mis_sesiones()
returns table (id uuid, creada_en timestamptz, actualizada_en timestamptz, user_agent text, ip text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.created_at, coalesce(s.refreshed_at, s.updated_at), s.user_agent, host(s.ip)
  from auth.sessions s
  where s.user_id = auth.uid()
  order by coalesce(s.refreshed_at, s.updated_at) desc
$$;
revoke all on function public.mis_sesiones() from public, anon;
grant execute on function public.mis_sesiones() to authenticated;

create or replace function public.cerrar_mi_sesion(p_sesion uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where id = p_sesion and user_id = auth.uid()
$$;
revoke all on function public.cerrar_mi_sesion(uuid) from public, anon;
grant execute on function public.cerrar_mi_sesion(uuid) to authenticated;

grant execute on function app.es_admin(), app.es_admin_verificado(), app.hoy_la_paz(),
  app.estado_mensualidad(boolean, date, date), app.sin_acentos(text) to authenticated;
