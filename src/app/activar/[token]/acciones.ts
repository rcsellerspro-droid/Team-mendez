"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { buscarInvitacionValida } from "@/lib/invitaciones/validar";
import { crearClienteServicio } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";

const esquema = z
  .object({
    token: z.string(),
    contrasena: z
      .string()
      .min(10, "La contraseña debe tener al menos 10 caracteres")
      .regex(/[A-Za-z]/, "Incluye al menos una letra")
      .regex(/[0-9]/, "Incluye al menos un número"),
    repetir: z.string(),
    acepto: z.literal("si", { message: "Debes aceptar la política de privacidad" }),
  })
  .refine((d) => d.contrasena === d.repetir, { message: "Las contraseñas no coinciden" });

export type EstadoActivacion = { error?: string };

export async function activarCuenta(_p: EstadoActivacion, datos: FormData): Promise<EstadoActivacion> {
  const r = esquema.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };

  const inv = await buscarInvitacionValida(r.data.token);
  if (!inv) return { error: "Esta invitación ya no es válida. Pide una nueva a tu entrenador." };

  const servicio = crearClienteServicio();

  // Marca la invitación como usada de forma atómica: solo una petición gana.
  const ahora = new Date().toISOString();
  const { data: tomada } = await servicio
    .from("invitaciones")
    .update({ usada_en: ahora })
    .eq("id", inv.id)
    .is("usada_en", null)
    .is("revocada_en", null)
    .gt("expira_en", ahora)
    .select("id");
  if (!tomada || tomada.length !== 1) return { error: "Esta invitación ya fue usada." };

  const { data: creado, error } = await servicio.auth.admin.createUser({
    email: inv.email,
    password: r.data.contrasena,
    email_confirm: true,
  });
  if (error || !creado.user) {
    await servicio.from("invitaciones").update({ usada_en: null }).eq("id", inv.id);
    return { error: "No se pudo crear la cuenta. Intenta de nuevo o avisa a tu entrenador." };
  }
  const usuarioId = creado.user.id;

  const { data: version } = await servicio
    .from("versiones_consentimiento")
    .select("id")
    .order("publicada_en", { ascending: false })
    .limit(1)
    .single();

  const pasos = await Promise.all([
    servicio.from("perfiles").insert({ id: usuarioId, rol: "alumno" }),
    servicio.from("alumnos").update({ usuario_id: usuarioId }).eq("id", inv.alumnoId),
    version ? servicio.from("consentimientos").insert({ usuario_id: usuarioId, version_id: version.id }) : Promise.resolve({ error: new Error("sin versión") }),
  ]);
  if (pasos.some((p) => p.error)) {
    return { error: "La cuenta quedó a medias. Avisa a tu entrenador para revisarla." };
  }

  const supabase = await crearClienteServidor();
  await supabase.auth.signInWithPassword({ email: inv.email, password: r.data.contrasena });
  redirect("/portal");
}
