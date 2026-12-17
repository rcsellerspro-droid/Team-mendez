import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Opcion = { id: number; nombre: string };
export type Catalogos = { categorias: Opcion[]; grupos: Opcion[]; equipos: Opcion[] };

export async function leerCatalogos(supabase: SupabaseClient): Promise<Catalogos> {
  const [c, g, e] = await Promise.all([
    supabase.from("ejercicio_categorias").select("id, nombre").order("orden").order("nombre"),
    supabase.from("grupos_musculares").select("id, nombre").order("orden").order("nombre"),
    supabase.from("equipamientos").select("id, nombre").order("orden").order("nombre"),
  ]);
  return { categorias: c.data ?? [], grupos: g.data ?? [], equipos: e.data ?? [] };
}

export function nombreDe(lista: Opcion[], id: number | null | undefined): string {
  return lista.find((x) => x.id === id)?.nombre ?? "—";
}

/** Enlaces temporales (1 hora) para fotos privadas de ejercicios. */
export async function urlsFotos(supabase: SupabaseClient, rutas: (string | null)[]): Promise<(string | null)[]> {
  return Promise.all(
    rutas.map(async (r) => {
      if (!r) return null;
      const { data } = await supabase.storage.from("ejercicios").createSignedUrl(r, 3600);
      return data?.signedUrl ?? null;
    }),
  );
}
