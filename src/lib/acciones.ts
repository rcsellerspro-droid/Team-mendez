import type { PostgrestError } from "@supabase/supabase-js";

export type Resultado = { error?: string; ok?: string };

/**
 * Mensaje para el usuario a partir de un error de la base. Los mensajes
 * que escribimos en las funciones SQL (raise exception) ya están en español
 * y se muestran tal cual; el resto se reemplaza por uno genérico.
 */
export function mensajeDeError(e: PostgrestError | null, generico = "No se pudo guardar."): string | undefined {
  if (!e) return undefined;
  if (e.code === "P0001" || e.code === "23514") return e.message;
  if (e.code === "23505") return "Ese registro ya existe.";
  if (e.code === "23P01") return "Las fechas se cruzan con otro período de este alumno.";
  if (e.code === "42501") return "Acción reservada al administrador con verificación en dos pasos.";
  return generico;
}
