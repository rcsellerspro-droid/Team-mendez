import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generarToken, HORAS_VIGENCIA_INVITACION } from "./token";
import { urlBase } from "@/lib/url";

/**
 * Crea una invitación nueva para el alumno y revoca las anteriores sin usar.
 * Usa el cliente del administrador: la base exige rol admin con 2FA.
 */
export async function crearInvitacion(
  supabase: SupabaseClient,
  alumnoId: string,
  adminId: string,
): Promise<{ enlace?: string; expira?: string; error?: string }> {
  const ahora = new Date();
  await supabase
    .from("invitaciones")
    .update({ revocada_en: ahora.toISOString() })
    .eq("alumno_id", alumnoId)
    .is("usada_en", null)
    .is("revocada_en", null);

  const { token, hash } = generarToken();
  const expira = new Date(ahora.getTime() + HORAS_VIGENCIA_INVITACION * 3600_000);
  const { error } = await supabase.from("invitaciones").insert({
    alumno_id: alumnoId,
    token_hash: hash,
    expira_en: expira.toISOString(),
    creada_por: adminId,
  });
  if (error) return { error: "No se pudo crear la invitación." };
  return { enlace: `${await urlBase()}/activar/${token}`, expira: expira.toISOString() };
}
