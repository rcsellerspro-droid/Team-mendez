"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/server";

const esquema = z.object({
  email: z.string().trim().email("Correo no válido"),
  contrasena: z.string().min(1, "Escribe tu contraseña"),
});

export type EstadoFormulario = { error?: string };

export async function ingresar(
  _previo: EstadoFormulario,
  datos: FormData,
): Promise<EstadoFormulario> {
  const r = esquema.safeParse({
    email: datos.get("email"),
    contrasena: datos.get("contrasena"),
  });
  if (!r.success) return { error: r.error.issues[0].message };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: r.data.email,
    password: r.data.contrasena,
  });
  // Mensaje genérico: no revela si el correo existe.
  if (error || !data.user) return { error: "Correo o contraseña incorrectos." };

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", data.user.id)
    .maybeSingle();

  redirect(perfil?.rol === "admin" ? "/admin/2fa" : "/portal");
}
