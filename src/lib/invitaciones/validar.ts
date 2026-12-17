import "server-only";
import { crearClienteServicio } from "@/lib/supabase/admin";
import { hashToken } from "./token";

export type InvitacionValida = {
  id: string;
  alumnoId: string;
  nombres: string;
  email: string;
};

/** Devuelve la invitación solo si está vigente, sin usar y sin revocar. */
export async function buscarInvitacionValida(token: string): Promise<InvitacionValida | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const servicio = crearClienteServicio();
  const { data } = await servicio
    .from("invitaciones")
    .select("id, alumno_id, expira_en, usada_en, revocada_en, alumnos(nombres, email, usuario_id)")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  if (!data || data.usada_en || data.revocada_en) return null;
  if (new Date(data.expira_en) <= new Date()) return null;
  const alumno = data.alumnos as unknown as { nombres: string; email: string; usuario_id: string | null } | null;
  if (!alumno || alumno.usuario_id) return null;
  return { id: data.id, alumnoId: data.alumno_id, nombres: alumno.nombres, email: alumno.email };
}
