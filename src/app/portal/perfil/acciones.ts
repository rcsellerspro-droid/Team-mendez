"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAlumno } from "@/lib/auth";

export type Estado = { ok?: string; error?: string };

export async function cambiarWhatsapp(_p: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirAlumno();
  const r = z.string().trim().regex(/^\+?[0-9 ]{7,20}$/).safeParse(datos.get("whatsapp"));
  if (!r.success) return { error: "Número de WhatsApp no válido." };
  const { error } = await supabase.rpc("actualizar_mi_whatsapp", { p_whatsapp: r.data });
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/portal/perfil");
  return { ok: "WhatsApp actualizado." };
}

const esquemaClave = z
  .object({
    contrasena: z.string().min(10, "Mínimo 10 caracteres").regex(/[A-Za-z]/, "Incluye una letra").regex(/[0-9]/, "Incluye un número"),
    repetir: z.string(),
  })
  .refine((d) => d.contrasena === d.repetir, { message: "Las contraseñas no coinciden" });

export async function cambiarContrasena(_p: Estado, datos: FormData): Promise<Estado> {
  const { supabase } = await exigirAlumno();
  const r = esquemaClave.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };
  const { error } = await supabase.auth.updateUser({ password: r.data.contrasena });
  if (error) return { error: "No se pudo cambiar la contraseña." };
  return { ok: "Contraseña cambiada." };
}

export async function cerrarSesion(datos: FormData): Promise<void> {
  const { supabase } = await exigirAlumno();
  const id = String(datos.get("sesion") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await supabase.rpc("cerrar_mi_sesion", { p_sesion: id });
  revalidatePath("/portal/perfil");
}
