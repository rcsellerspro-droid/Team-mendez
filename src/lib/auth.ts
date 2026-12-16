import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";

export type Rol = "admin" | "alumno";

export async function obtenerSesion() {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", user.id)
    .maybeSingle();

  const { data: aal } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  return {
    supabase,
    user,
    rol: (perfil?.rol ?? null) as Rol | null,
    nivelActual: aal?.currentLevel ?? null,
    nivelSiguiente: aal?.nextLevel ?? null,
  };
}

/** Exige administrador con segundo factor verificado. */
export async function exigirAdmin() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/ingresar");
  if (sesion.rol !== "admin") redirect("/portal");
  if (sesion.nivelActual !== "aal2") redirect("/admin/2fa");
  return sesion;
}

/** Exige un alumno con ficha vinculada. */
export async function exigirAlumno() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/ingresar");
  if (sesion.rol === "admin") redirect("/admin");
  if (sesion.rol !== "alumno") redirect("/ingresar");
  return sesion;
}
