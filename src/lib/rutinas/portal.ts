import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FichaBreve } from "@/components/vista-rutina";
import { crearClienteServicio } from "@/lib/supabase/admin";

/**
 * Fichas de los ejercicios que el alumno puede ver. La lectura pasa por RLS
 * (solo ejercicios de versiones visibles para él); las fotos son privadas y
 * se firman en el servidor con validez de 1 hora.
 */
export async function fichasParaAlumno(supabase: SupabaseClient, ids: string[]): Promise<Record<string, FichaBreve>> {
  if (!ids.length) return {};
  const { data } = await supabase
    .from("ejercicios")
    .select("id, instrucciones, errores_frecuentes, respiracion, indicaciones, fase_excentrica, fase_concentrica, foto1_ruta, foto2_ruta")
    .in("id", ids);
  const servicio = crearClienteServicio();
  const salida: Record<string, FichaBreve> = {};
  for (const e of data ?? []) {
    const rutas = [e.foto1_ruta, e.foto2_ruta].filter(Boolean) as string[];
    const fotos: string[] = [];
    for (const r of rutas) {
      const { data: s } = await servicio.storage.from("ejercicios").createSignedUrl(r, 3600);
      if (s?.signedUrl) fotos.push(s.signedUrl);
    }
    salida[e.id] = { ...e, fotos };
  }
  return salida;
}
