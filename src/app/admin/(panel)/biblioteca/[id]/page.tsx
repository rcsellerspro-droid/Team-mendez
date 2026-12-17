import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioAccion } from "@/components/formulario-accion";
import { Aviso, Tarjeta } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { leerCatalogos, urlsFotos } from "@/lib/biblioteca/catalogos";
import { alternarFavorito, cambiarArchivado } from "../acciones";
import { FotoEjercicio } from "../foto";
import { FormularioEjercicio } from "../formulario";

export default async function FichaEjercicio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await exigirAdmin();
  const { data: e } = await supabase.from("ejercicios").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const [catalogos, { data: sec }, { data: fav }, { count: usos }] = await Promise.all([
    leerCatalogos(supabase),
    supabase.from("ejercicio_musculos_secundarios").select("grupo_id").eq("ejercicio_id", id),
    supabase.from("ejercicio_favoritos").select("ejercicio_id").eq("ejercicio_id", id).eq("usuario_id", user.id).maybeSingle(),
    supabase.from("rutina_version_ejercicios").select("version_id", { count: "exact", head: true }).eq("ejercicio_id", id),
  ]);
  const [url1, url2] = await urlsFotos(supabase, [e.foto1_ruta, e.foto2_ruta]);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/biblioteca" className="text-sm text-white/60">← Biblioteca</Link>
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">{e.nombre}</h1>
        <FormularioAccion accion={alternarFavorito} textoBoton={fav ? "★ Favorito" : "☆ Marcar favorito"} variante="secundario">
          <input type="hidden" name="id" value={id} />
        </FormularioAccion>
      </div>
      {e.archivado ? <Aviso tipo="info">Archivado: no aparece en la biblioteca ni en el constructor. Las rutinas que ya lo usan no cambian.</Aviso> : null}
      {e.fotos_de_ejemplo ? <Aviso tipo="info">Tiene fotos de ejemplo de un banco de imágenes. Sustitúyelas por fotos propias antes de operar con alumnos reales.</Aviso> : null}

      <Tarjeta>
        <h2 className="mb-3 font-semibold">Fotos</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FotoEjercicio id={id} numero={1} url={url1} fuente={e.foto1_fuente} />
          <FotoEjercicio id={id} numero={2} url={url2} fuente={e.foto2_fuente} />
        </div>
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-3 font-semibold">Ficha</h2>
        <FormularioEjercicio catalogos={catalogos} e={{ ...e, secundarios: (sec ?? []).map((s) => s.grupo_id) }} />
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-1 font-semibold">{e.archivado ? "Restaurar" : "Archivar"}</h2>
        <p className="mb-3 text-sm text-white/60">
          Los ejercicios nunca se borran. {usos ? `Aparece en ${usos} versión(es) de rutinas publicadas.` : "Todavía no se usa en rutinas publicadas."}
        </p>
        <FormularioAccion accion={cambiarArchivado} textoBoton={e.archivado ? "Restaurar ejercicio" : "Archivar ejercicio"} variante="secundario">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="archivar" value={e.archivado ? "no" : "si"} />
        </FormularioAccion>
      </Tarjeta>
    </div>
  );
}
