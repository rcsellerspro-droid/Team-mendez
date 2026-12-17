"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mensajeDeError, type Resultado } from "@/lib/acciones";
import { exigirAdmin } from "@/lib/auth";

const uuid = z.string().uuid();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
const motivo = z.string().trim().min(3, "Escribe el motivo").max(300);

function datosDe(fd: FormData) {
  return Object.fromEntries(fd);
}
function listo(alumnoId: string, ok: string): Resultado {
  revalidatePath(`/admin/alumnos/${alumnoId}`);
  revalidatePath("/admin");
  return { ok };
}

export async function renovar(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z
    .object({ alumnoId: uuid, inicio: fecha, vencimiento: fecha, precio: z.coerce.number().positive("El precio debe ser mayor que 0") })
    .safeParse(datosDe(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("renovar_mensualidad", {
    p_alumno: r.data.alumnoId, p_inicio: r.data.inicio, p_vencimiento: r.data.vencimiento, p_precio: r.data.precio,
  });
  if (error) return { error: mensajeDeError(error) };
  return listo(r.data.alumnoId, "Mensualidad renovada.");
}

export async function reponer(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z
    .object({ alumnoId: uuid, periodoId: uuid, dias: z.coerce.number().int().min(1, "Mínimo 1 día").max(366), motivo })
    .safeParse(datosDe(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("reponer_dias", { p_periodo: r.data.periodoId, p_dias: r.data.dias, p_motivo: r.data.motivo });
  if (error) return { error: mensajeDeError(error) };
  return listo(r.data.alumnoId, `Se repusieron ${r.data.dias} días.`);
}

export async function corregir(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z.object({ alumnoId: uuid, periodoId: uuid, inicio: fecha, vencimiento: fecha, motivo }).safeParse(datosDe(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("corregir_periodo", {
    p_periodo: r.data.periodoId, p_inicio: r.data.inicio, p_vencimiento: r.data.vencimiento, p_motivo: r.data.motivo,
  });
  if (error) return { error: mensajeDeError(error) };
  return listo(r.data.alumnoId, "Período corregido. Las fechas anteriores quedan en el historial.");
}

export async function registrarPago(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z
    .object({
      alumnoId: uuid, periodoId: uuid, monto: z.coerce.number().positive(),
      metodo: z.enum(["qr", "efectivo", "transferencia"], { message: "Elige el método" }),
      fecha, notas: z.string().trim().max(500),
    })
    .safeParse(datosDe(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("pagos").insert({
    periodo_id: r.data.periodoId, alumno_id: r.data.alumnoId, monto_bs: r.data.monto,
    metodo: r.data.metodo, fecha_pago: r.data.fecha, notas: r.data.notas,
  });
  if (error) return { error: error.code === "23505" ? "Ese período ya tiene un pago registrado." : mensajeDeError(error) };
  revalidatePath("/admin/pagos");
  return listo(r.data.alumnoId, "Pago registrado.");
}

export async function anularPago(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z.object({ alumnoId: uuid, pagoId: uuid, motivo }).safeParse(datosDe(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("anular_pago", { p_pago: r.data.pagoId, p_motivo: r.data.motivo });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin/pagos");
  return listo(r.data.alumnoId, "Pago anulado.");
}

export async function cambiarInactivo(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z.object({ alumnoId: uuid, inactivo: z.enum(["si", "no"]) }).safeParse(datosDe(fd));
  if (!r.success) return { error: "Datos no válidos" };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("cambiar_inactivo", { p_alumno: r.data.alumnoId, p_inactivo: r.data.inactivo === "si" });
  if (error) return { error: mensajeDeError(error) };
  return listo(r.data.alumnoId, r.data.inactivo === "si" ? "Alumno marcado como inactivo." : "Alumno reactivado.");
}

export async function guardarHorario(_p: Resultado, fd: FormData): Promise<Resultado> {
  const base = z
    .object({ alumnoId: uuid, plan: z.enum(["LUN_VIE", "LUN_MIE_VIE"]), desde: fecha, duracion: z.coerce.number().int().min(1).max(60, "Máximo 60 minutos") })
    .safeParse(datosDe(fd));
  if (!base.success) return { error: base.error.issues[0].message };
  const dias = base.data.plan === "LUN_VIE" ? [1, 2, 3, 4, 5] : [1, 3, 5];
  const bloques = [];
  for (const d of dias) {
    const hora = String(fd.get(`hora_${d}`) ?? "");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return { error: "Falta la hora de algún día" };
    bloques.push({ dia: d, hora, duracion: base.data.duracion });
  }
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("guardar_horario", {
    p_alumno: base.data.alumnoId, p_plan: base.data.plan, p_vigente_desde: base.data.desde, p_bloques: bloques,
  });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath("/admin/agenda");
  return listo(base.data.alumnoId, "Horario guardado.");
}
