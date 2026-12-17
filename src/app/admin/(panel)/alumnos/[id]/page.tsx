import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar, InsigniaEstado } from "@/components/estado";
import { Tarjeta } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { edadEn, enlaceWhatsApp, formatoBs, PLANES, type Estado, type Plan } from "@/lib/etiquetas";
import { diaCalendarioLaPaz, formatearFecha, formatearHora, isoAFechaVisible } from "@/lib/fechas";
import { ESTADOS_RUTINA, type EstadoRutina } from "@/lib/rutinas/modelo";
import { GenerarInvitacion } from "./invitar";

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-white/50">{etiqueta}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

const ACCIONES: Record<string, string> = { INSERT: "Creación", UPDATE: "Cambio", DELETE: "Eliminación" };
const TABLAS: Record<string, string> = {
  alumnos: "Datos del alumno",
  precios_alumno: "Precio",
  periodos_mensualidad: "Mensualidad",
  invitaciones: "Invitación",
  pagos: "Pago",
  horario_versiones: "Horario",
};

export default async function FichaAlumno({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await exigirAdmin();

  const { data: a } = await supabase.from("v_alumnos_admin").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();

  const [{ data: precio }, { data: invitaciones }, { data: periodos }, { data: rutinas }] = await Promise.all([
    supabase.from("precios_alumno").select("precio_mensual_bs, vigente_desde").eq("alumno_id", id).order("vigente_desde", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("invitaciones").select("id, expira_en, usada_en, revocada_en, creada_en").eq("alumno_id", id).order("creada_en", { ascending: false }).limit(1),
    supabase.from("periodos_mensualidad").select("id").eq("alumno_id", id),
    supabase.from("rutinas").select("id, nombre, estado, cambios_sin_publicar").eq("alumno_id", id).order("actualizado_en", { ascending: false }),
  ]);
  const ids = [id, ...(invitaciones ?? []).map((i) => i.id), ...(periodos ?? []).map((p) => p.id)];
  const { data: historial } = await supabase
    .from("auditoria")
    .select("id, ocurrido_en, tabla, accion")
    .in("registro_id", ids)
    .order("ocurrido_en", { ascending: false })
    .limit(15);

  const nombre = `${a.nombres} ${a.apellidos}`;
  const hoy = diaCalendarioLaPaz();
  const ultima = invitaciones?.[0];
  const estadoInvitacion = a.usuario_id
    ? "Cuenta activada"
    : !ultima
      ? "Sin invitación"
      : ultima.revocada_en
        ? "Revocada"
        : new Date(ultima.expira_en) < new Date()
          ? "Vencida sin usar"
          : "Pendiente de activación";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Avatar nombre={nombre} />
        <div className="flex-1">
          <h1 className="text-lg font-semibold leading-tight">{nombre}</h1>
          <p className="text-xs text-white/50">{a.email}</p>
        </div>
        <InsigniaEstado estado={a.estado as Estado} />
      </div>

      <a
        href={enlaceWhatsApp(a.whatsapp)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl border border-verde/50 py-3 text-center text-sm font-semibold text-verde"
      >
        Abrir WhatsApp ({a.whatsapp})
      </a>

      <Tarjeta>
        <h2 className="mb-1 font-semibold">Datos personales</h2>
        <dl className="divide-y divide-white/10">
          <Dato etiqueta="Nacimiento">{isoAFechaVisible(a.fecha_nacimiento)} ({edadEn(a.fecha_nacimiento, hoy)} años)</Dato>
          <Dato etiqueta="Sexo">{a.sexo === "F" ? "Femenino" : "Masculino"}</Dato>
          <Dato etiqueta="Objetivo">{a.objetivo || "—"}</Dato>
        </dl>
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-1 font-semibold">Plan y mensualidad</h2>
        <dl className="divide-y divide-white/10">
          <Dato etiqueta="Plan">{PLANES[a.plan as Plan]}</Dato>
          <Dato etiqueta="Precio acordado">{precio ? formatoBs(Number(precio.precio_mensual_bs)) : "—"}</Dato>
          <Dato etiqueta="Período actual">
            {a.fecha_inicio ? `${isoAFechaVisible(a.fecha_inicio)} al ${isoAFechaVisible(a.fecha_vencimiento)}` : "—"}
          </Dato>
        </dl>
      </Tarjeta>

      <Tarjeta>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Rutinas</h2>
          <Link href={`/admin/rutinas/nueva?alumno=${a.id}`} className="text-sm text-verde">+ Crear rutina</Link>
        </div>
        {rutinas?.length ? (
          <ul className="flex flex-col divide-y divide-white/10 text-sm">
            {rutinas.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/rutinas/${r.id}`} className="flex justify-between gap-3 py-2">
                  <span>{r.nombre}</span>
                  <span className="text-white/50">
                    {ESTADOS_RUTINA[r.estado as EstadoRutina].texto}{r.estado === "publicada" && r.cambios_sin_publicar ? " · cambios sin publicar" : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-white/50">Sin rutinas todavía.</p>
        )}
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-1 font-semibold">Acceso al portal</h2>
        <p className="mb-3 text-sm text-white/60">{estadoInvitacion}</p>
        {!a.usuario_id ? <GenerarInvitacion alumnoId={a.id} nombre={a.nombres} whatsapp={a.whatsapp} /> : null}
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-2 font-semibold">Historial administrativo</h2>
        <ul className="flex flex-col gap-1.5 text-sm">
          {(historial ?? []).map((h) => {
            const f = new Date(h.ocurrido_en);
            return (
              <li key={h.id} className="flex justify-between gap-3">
                <span>{ACCIONES[h.accion] ?? h.accion}: {TABLAS[h.tabla] ?? h.tabla}</span>
                <span className="text-white/50">{formatearFecha(f)} {formatearHora(f)}</span>
              </li>
            );
          })}
        </ul>
      </Tarjeta>
    </div>
  );
}
