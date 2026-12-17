"use server";

import { exigirAdmin } from "@/lib/auth";
import { crearInvitacion } from "@/lib/invitaciones/crear";

export type ResultadoInvitacion = { enlace?: string; expira?: string; error?: string };

export async function nuevaInvitacion(
  _p: ResultadoInvitacion,
  datos: FormData,
): Promise<ResultadoInvitacion> {
  const { supabase, user } = await exigirAdmin();
  const alumnoId = String(datos.get("alumnoId") ?? "");
  const { data: alumno } = await supabase
    .from("alumnos")
    .select("id, usuario_id")
    .eq("id", alumnoId)
    .maybeSingle();
  if (!alumno) return { error: "Alumno no encontrado." };
  if (alumno.usuario_id) return { error: "Este alumno ya activó su cuenta." };
  return crearInvitacion(supabase, alumnoId, user.id);
}
