-- TEAM MENDEZ: módulos 1.3 (mensualidades), 1.4 (pagos) y 1.5 (horario).
-- Reglas:
--   * Nada se borra. Los períodos solo cambian por funciones que dejan
--     registro con motivo (reposición, corrección).
--   * El alumno no tiene ninguna política sobre períodos, pagos ni precios.
--   * Fechas de calendario en hora de La Paz (app.hoy_la_paz()).

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- 1.3 Mensualidades
-- ---------------------------------------------------------------------------
create type public.tipo_periodo as enum ('inicial', 'renovacion');
create type public.tipo_movimiento as enum ('alta', 'renovacion', 'reposicion', 'correccion');

alter table public.periodos_mensualidad
  add column tipo public.tipo_periodo not null default 'inicial',
  add column precio_bs numeric(10, 2),
  add column creado_por uuid default auth.uid();

-- Precio congelado al crear el período: cambiar el precio después no
-- altera lo que ya se cobró ni lo que se debe de períodos anteriores.
create or replace function app.fijar_precio_periodo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.precio_bs is null then
    select pa.precio_mensual_bs into new.precio_bs
    from public.precios_alumno pa
    where pa.alumno_id = new.alumno_id and pa.vigente_desde <= new.fecha_inicio
    order by pa.vigente_desde desc, pa.creado_en desc
    limit 1;
    if new.precio_bs is null then
      select pa.precio_mensual_bs into new.precio_bs
      from public.precios_alumno pa
      where pa.alumno_id = new.alumno_id
      order by pa.vigente_desde asc
      limit 1;
    end if;
  end if;
  if new.precio_bs is null then
    raise exception 'El alumno no tiene precio registrado';
  end if;
  return new;
end $$;
create trigger periodos_precio before insert on public.periodos_mensualidad
  for each row execute function app.fijar_precio_periodo();

update public.periodos_mensualidad pm set precio_bs = (
  select pa.precio_mensual_bs from public.precios_alumno pa
  where pa.alumno_id = pm.alumno_id order by pa.vigente_desde desc limit 1
) where precio_bs is null;
alter table public.periodos_mensualidad alter column precio_bs set not null;
alter table public.periodos_mensualidad add check (precio_bs > 0);

-- Dos períodos del mismo alumno no pueden compartir días.
alter table public.periodos_mensualidad
  add constraint periodos_sin_solape exclude using gist (
    alumno_id with =,
    daterange(fecha_inicio, fecha_vencimiento, '[]') with &&
  );

-- Historial de cada cambio de fechas, con motivo.
create table public.movimientos_mensualidad (
  id bigint generated always as identity primary key,
  periodo_id uuid not null references public.periodos_mensualidad (id) on delete restrict,
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  tipo public.tipo_movimiento not null,
  dias integer,
  inicio_antes date,
  vencimiento_antes date,
  inicio_despues date not null,
  vencimiento_despues date not null,
  motivo text not null default '',
  actor_id uuid default auth.uid(),
  ocurrido_en timestamptz not null default now()
);
create index movimientos_alumno on public.movimientos_mensualidad (alumno_id, ocurrido_en desc);
alter table public.movimientos_mensualidad enable row level security;
create policy "admin lee movimientos" on public.movimientos_mensualidad
  for select to authenticated using (app.es_admin_verificado());

create or replace function app.registrar_alta_periodo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.movimientos_mensualidad
    (periodo_id, alumno_id, tipo, inicio_despues, vencimiento_despues, actor_id)
  values (new.id, new.alumno_id,
          case when new.tipo = 'renovacion' then 'renovacion'::public.tipo_movimiento else 'alta' end,
          new.fecha_inicio, new.fecha_vencimiento, auth.uid());
  return new;
end $$;
create trigger periodos_movimiento_alta after insert on public.periodos_mensualidad
  for each row execute function app.registrar_alta_periodo();

-- El admin ya no edita períodos directamente: solo lee e inserta.
-- Reposiciones y correcciones pasan por las funciones de abajo.
drop policy "admin gestiona periodos" on public.periodos_mensualidad;
create policy "admin lee periodos" on public.periodos_mensualidad
  for select to authenticated using (app.es_admin_verificado());
create policy "admin crea periodos" on public.periodos_mensualidad
  for insert to authenticated with check (app.es_admin_verificado());

create or replace function app.exigir_admin_verificado() returns void
language plpgsql stable as $$
begin
  if not app.es_admin_verificado() then
    raise exception 'Acción reservada al administrador con verificación en dos pasos'
      using errcode = '42501';
  end if;
end $$;

-- Reposición: suma días al vencimiento (01/01–31/01 + 4 = 04/02).
create or replace function public.reponer_dias(p_periodo uuid, p_dias integer, p_motivo text)
returns date
language plpgsql security definer set search_path = '' as $$
declare
  p public.periodos_mensualidad;
  nuevo date;
begin
  perform app.exigir_admin_verificado();
  if p_dias is null or p_dias < 1 or p_dias > 366 then
    raise exception 'Los días a reponer deben estar entre 1 y 366';
  end if;
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo de la reposición';
  end if;
  select * into p from public.periodos_mensualidad where id = p_periodo for update;
  if not found then raise exception 'Período no encontrado'; end if;
  nuevo := p.fecha_vencimiento + p_dias;
  update public.periodos_mensualidad set fecha_vencimiento = nuevo where id = p.id;
  insert into public.movimientos_mensualidad
    (periodo_id, alumno_id, tipo, dias, inicio_antes, vencimiento_antes,
     inicio_despues, vencimiento_despues, motivo)
  values (p.id, p.alumno_id, 'reposicion', p_dias, p.fecha_inicio, p.fecha_vencimiento,
          p.fecha_inicio, nuevo, trim(p_motivo));
  return nuevo;
end $$;

-- Corrección: cambia inicio y/o vencimiento. Lo anterior queda en el historial.
create or replace function public.corregir_periodo(
  p_periodo uuid, p_inicio date, p_vencimiento date, p_motivo text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.periodos_mensualidad;
begin
  perform app.exigir_admin_verificado();
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo de la corrección';
  end if;
  if p_inicio is null or p_vencimiento is null or p_vencimiento < p_inicio then
    raise exception 'El vencimiento no puede ser anterior al inicio';
  end if;
  select * into p from public.periodos_mensualidad where id = p_periodo for update;
  if not found then raise exception 'Período no encontrado'; end if;
  if p.fecha_inicio = p_inicio and p.fecha_vencimiento = p_vencimiento then
    raise exception 'Las fechas no cambiaron';
  end if;
  update public.periodos_mensualidad
    set fecha_inicio = p_inicio, fecha_vencimiento = p_vencimiento
    where id = p.id;
  insert into public.movimientos_mensualidad
    (periodo_id, alumno_id, tipo, inicio_antes, vencimiento_antes,
     inicio_despues, vencimiento_despues, motivo)
  values (p.id, p.alumno_id, 'correccion', p.fecha_inicio, p.fecha_vencimiento,
          p_inicio, p_vencimiento, trim(p_motivo));
end $$;

-- Renovación: nuevo período con fechas libres. Si el precio cambia, queda
-- registrado como precio nuevo desde el inicio del período.
create or replace function public.renovar_mensualidad(
  p_alumno uuid, p_inicio date, p_vencimiento date, p_precio numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actual numeric;
  nuevo uuid;
begin
  perform app.exigir_admin_verificado();
  if p_inicio is null or p_vencimiento is null or p_vencimiento < p_inicio then
    raise exception 'El vencimiento no puede ser anterior al inicio';
  end if;
  if p_precio is null or p_precio <= 0 then
    raise exception 'El precio debe ser mayor que 0';
  end if;
  if not exists (select 1 from public.alumnos where id = p_alumno) then
    raise exception 'Alumno no encontrado';
  end if;
  select precio_mensual_bs into actual from public.precios_alumno
    where alumno_id = p_alumno order by vigente_desde desc, creado_en desc limit 1;
  if actual is distinct from p_precio then
    insert into public.precios_alumno (alumno_id, precio_mensual_bs, vigente_desde)
    values (p_alumno, p_precio, p_inicio);
  end if;
  insert into public.periodos_mensualidad (alumno_id, fecha_inicio, fecha_vencimiento, tipo, precio_bs)
  values (p_alumno, p_inicio, p_vencimiento, 'renovacion', p_precio)
  returning id into nuevo;
  return nuevo;
exception when exclusion_violation then
  raise exception 'Las fechas se cruzan con otro período de este alumno';
end $$;

-- Marcar o quitar Inactiva (D3: manual).
create or replace function public.cambiar_inactivo(p_alumno uuid, p_inactivo boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.exigir_admin_verificado();
  update public.alumnos set inactivo = p_inactivo where id = p_alumno;
  if not found then raise exception 'Alumno no encontrado'; end if;
end $$;

-- D1: con la mensualidad vencida se bloquea solo la rutina. La usará el módulo 1.8.
create or replace function app.rutina_bloqueada(p_alumno uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select app.hoy_la_paz() > max(pm.fecha_vencimiento)
    from public.periodos_mensualidad pm where pm.alumno_id = p_alumno
  ), true)
$$;

-- ---------------------------------------------------------------------------
-- 1.4 Pagos (importe completo del período, sin pagos parciales)
-- ---------------------------------------------------------------------------
create type public.metodo_pago as enum ('qr', 'efectivo', 'transferencia');

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  periodo_id uuid not null references public.periodos_mensualidad (id) on delete restrict,
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  monto_bs numeric(10, 2) not null check (monto_bs > 0),
  metodo public.metodo_pago not null,
  fecha_pago date not null default app.hoy_la_paz(),
  notas text not null default '' check (length(notas) <= 500),
  registrado_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  anulado_en timestamptz,
  anulado_por uuid,
  motivo_anulacion text
);
-- Un solo pago vigente por período.
create unique index pagos_un_vigente_por_periodo on public.pagos (periodo_id) where anulado_en is null;
create index pagos_fecha on public.pagos (fecha_pago desc) where anulado_en is null;
create index pagos_alumno on public.pagos (alumno_id, fecha_pago desc);
alter table public.pagos enable row level security;
create policy "admin lee pagos" on public.pagos
  for select to authenticated using (app.es_admin_verificado());
create policy "admin registra pagos" on public.pagos
  for insert to authenticated with check (app.es_admin_verificado() and anulado_en is null);
-- Sin UPDATE ni DELETE: un pago erróneo se anula con motivo.

create or replace function app.validar_pago() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.periodos_mensualidad;
begin
  select * into p from public.periodos_mensualidad where id = new.periodo_id;
  if not found then raise exception 'Período no encontrado'; end if;
  new.alumno_id := p.alumno_id;
  if new.monto_bs <> p.precio_bs then
    raise exception 'El importe debe ser el precio completo del período: % Bs', p.precio_bs
      using errcode = '23514';
  end if;
  if new.fecha_pago > app.hoy_la_paz() then
    raise exception 'La fecha de pago no puede ser futura';
  end if;
  new.registrado_por := auth.uid();
  new.creado_en := now();
  return new;
end $$;
create trigger pagos_validar before insert on public.pagos
  for each row execute function app.validar_pago();
create trigger auditar_pagos after insert or update or delete on public.pagos
  for each row execute function app.auditar();

create or replace function public.anular_pago(p_pago uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.exigir_admin_verificado();
  if coalesce(trim(p_motivo), '') = '' then
    raise exception 'Escribe el motivo de la anulación';
  end if;
  update public.pagos
    set anulado_en = now(), anulado_por = auth.uid(), motivo_anulacion = trim(p_motivo)
    where id = p_pago and anulado_en is null;
  if not found then raise exception 'Pago no encontrado o ya anulado'; end if;
end $$;

-- Pago pendiente: período renovado o vencido sin pago vigente.
create or replace view public.v_pagos_pendientes
with (security_invoker = true) as
select pm.id as periodo_id, pm.alumno_id, a.nombres, a.apellidos, a.whatsapp,
       pm.fecha_inicio, pm.fecha_vencimiento, pm.tipo, pm.precio_bs
from public.periodos_mensualidad pm
join public.alumnos a on a.id = pm.alumno_id
where not a.inactivo
  and (pm.tipo = 'renovacion' or app.hoy_la_paz() > pm.fecha_vencimiento)
  and not exists (
    select 1 from public.pagos pg where pg.periodo_id = pm.id and pg.anulado_en is null
  );

-- ---------------------------------------------------------------------------
-- 1.5 Horario: una hora de inicio por día (D2), máximo 60 minutos.
-- Cada cambio crea una versión nueva con fecha efectiva; las anteriores quedan.
-- ---------------------------------------------------------------------------
create table public.horario_versiones (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid not null references public.alumnos (id) on delete restrict,
  plan public.plan_entrenamiento not null,
  vigente_desde date not null,
  creado_en timestamptz not null default now(),
  creado_por uuid default auth.uid(),
  unique (alumno_id, vigente_desde)
);
create table public.horario_bloques (
  version_id uuid not null references public.horario_versiones (id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 1 and 7),
  hora_inicio time not null,
  duracion_min smallint not null default 60 check (duracion_min between 1 and 60),
  primary key (version_id, dia_semana)
);
alter table public.horario_versiones enable row level security;
alter table public.horario_bloques enable row level security;
create policy "admin lee horarios" on public.horario_versiones
  for select to authenticated using (app.es_admin_verificado());
create policy "alumno ve su horario" on public.horario_versiones
  for select to authenticated using (
    alumno_id in (select id from public.alumnos where usuario_id = auth.uid())
  );
create policy "admin lee bloques" on public.horario_bloques
  for select to authenticated using (app.es_admin_verificado());
create policy "alumno ve sus bloques" on public.horario_bloques
  for select to authenticated using (
    version_id in (
      select hv.id from public.horario_versiones hv
      join public.alumnos a on a.id = hv.alumno_id
      where a.usuario_id = auth.uid()
    )
  );
create trigger auditar_horarios after insert or update or delete on public.horario_versiones
  for each row execute function app.auditar();

create or replace function app.dias_del_plan(p_plan public.plan_entrenamiento) returns smallint[]
language sql immutable as $$
  select case p_plan
    when 'LUN_VIE' then array[1, 2, 3, 4, 5]::smallint[]
    when 'LUN_MIE_VIE' then array[1, 3, 5]::smallint[]
  end
$$;

-- p_bloques: [{"dia": 1, "hora": "14:40", "duracion": 60}, ...]
create or replace function public.guardar_horario(
  p_alumno uuid, p_plan public.plan_entrenamiento, p_vigente_desde date, p_bloques jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid;
  dias smallint[];
  recibidos smallint[];
  b jsonb;
begin
  perform app.exigir_admin_verificado();
  if p_vigente_desde is null then raise exception 'Indica desde qué fecha rige'; end if;
  if not exists (select 1 from public.alumnos where id = p_alumno) then
    raise exception 'Alumno no encontrado';
  end if;
  dias := app.dias_del_plan(p_plan);
  select coalesce(array_agg((x ->> 'dia')::smallint order by (x ->> 'dia')::smallint), '{}')
    into recibidos from jsonb_array_elements(p_bloques) x;
  if recibidos <> dias then
    raise exception 'El horario debe tener una hora para cada día del plan';
  end if;

  -- Si ya hay una versión con la misma fecha, se reemplaza (queda en auditoría).
  delete from public.horario_versiones where alumno_id = p_alumno and vigente_desde = p_vigente_desde;
  insert into public.horario_versiones (alumno_id, plan, vigente_desde)
  values (p_alumno, p_plan, p_vigente_desde) returning id into v;
  for b in select * from jsonb_array_elements(p_bloques) loop
    insert into public.horario_bloques (version_id, dia_semana, hora_inicio, duracion_min)
    values (v, (b ->> 'dia')::smallint, (b ->> 'hora')::time, coalesce((b ->> 'duracion')::smallint, 60));
  end loop;

  -- El plan del alumno sigue al horario vigente hoy. El precio no cambia.
  update public.alumnos a set plan = hv.plan
  from (
    select plan from public.horario_versiones
    where alumno_id = p_alumno and vigente_desde <= app.hoy_la_paz()
    order by vigente_desde desc limit 1
  ) hv
  where a.id = p_alumno and a.plan <> hv.plan;
  return v;
end $$;

-- Agenda: cada alumno no inactivo en su hora, día por día. La usa el admin
-- (ve a todos) y el alumno (RLS le deja ver solo lo suyo).
create or replace function public.agenda(p_desde date, p_hasta date)
returns table (
  fecha date, alumno_id uuid, nombres text, apellidos text,
  hora_inicio time, hora_fin time, plan public.plan_entrenamiento
)
language sql stable security invoker set search_path = '' as $$
  select d::date, a.id, a.nombres, a.apellidos,
         b.hora_inicio, (b.hora_inicio + make_interval(mins => b.duracion_min))::time,
         hv.plan
  from generate_series(p_desde, least(p_hasta, p_desde + 62), interval '1 day') d
  join public.alumnos a on not a.inactivo
  join lateral (
    select * from public.horario_versiones v
    where v.alumno_id = a.id and v.vigente_desde <= d::date
    order by v.vigente_desde desc limit 1
  ) hv on true
  join public.horario_bloques b
    on b.version_id = hv.id and b.dia_semana = extract(isodow from d)::smallint
  order by 1, 5, 3, 4
$$;
revoke all on function public.agenda(date, date) from public, anon;
grant execute on function public.agenda(date, date) to authenticated;

-- La vista del admin muestra el plan del horario vigente.
create or replace view public.v_alumnos_admin
with (security_invoker = true) as
select
  a.id, a.nombres, a.apellidos, a.email, a.whatsapp,
  coalesce(hv.plan, a.plan) as plan, a.sexo,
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
) p on true
left join lateral (
  select v.plan from public.horario_versiones v
  where v.alumno_id = a.id and v.vigente_desde <= app.hoy_la_paz()
  order by v.vigente_desde desc limit 1
) hv on true;

-- Permisos de ejecución
revoke all on function public.reponer_dias(uuid, integer, text) from public, anon;
revoke all on function public.corregir_periodo(uuid, date, date, text) from public, anon;
revoke all on function public.renovar_mensualidad(uuid, date, date, numeric) from public, anon;
revoke all on function public.cambiar_inactivo(uuid, boolean) from public, anon;
revoke all on function public.anular_pago(uuid, text) from public, anon;
revoke all on function public.guardar_horario(uuid, public.plan_entrenamiento, date, jsonb) from public, anon;
grant execute on function public.reponer_dias(uuid, integer, text),
  public.corregir_periodo(uuid, date, date, text),
  public.renovar_mensualidad(uuid, date, date, numeric),
  public.cambiar_inactivo(uuid, boolean),
  public.anular_pago(uuid, text),
  public.guardar_horario(uuid, public.plan_entrenamiento, date, jsonb) to authenticated;
grant execute on function app.exigir_admin_verificado(), app.dias_del_plan(public.plan_entrenamiento) to authenticated;
