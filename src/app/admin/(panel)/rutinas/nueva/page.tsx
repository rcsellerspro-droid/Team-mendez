import Link from "next/link";
import { FormularioAccion } from "@/components/formulario-accion";
import { Campo, Selector } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { ORGANIZACIONES } from "@/lib/rutinas/modelo";
import { crearRutina } from "../acciones";

export default async function NuevaRutina({ searchParams }: { searchParams: Promise<{ alumno?: string; plantilla?: string }> }) {
  const { supabase } = await exigirAdmin();
  const sp = await searchParams;
  const esPlantilla = sp.plantilla === "1";
  const [{ data: alumnos }, { data: plantillas }] = await Promise.all([
    supabase.from("alumnos").select("id, nombres, apellidos").eq("inactivo", false).order("apellidos"),
    supabase.from("rutinas").select("id, nombre").is("alumno_id", null).neq("estado", "archivada").order("nombre"),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/rutinas" className="text-sm text-white/60">← Rutinas</Link>
      <h1 className="text-xl font-semibold">{esPlantilla ? "Nueva plantilla" : "Nueva rutina"}</h1>
      <FormularioAccion accion={crearRutina} textoBoton="Crear y abrir el constructor">
        <Campo etiqueta="Nombre" name="nombre" required placeholder={esPlantilla ? "Ej. Hipertrofia 4 días" : "Ej. Bloque 1 · Fuerza base"} />
        {esPlantilla ? (
          <input type="hidden" name="alumnoId" value="" />
        ) : (
          <Selector etiqueta="Alumno" name="alumnoId" defaultValue={sp.alumno ?? ""} required>
            <option value="" disabled>Elegir alumno</option>
            {(alumnos ?? []).map((a) => <option key={a.id} value={a.id}>{a.nombres} {a.apellidos}</option>)}
          </Selector>
        )}
        <Selector etiqueta="Organización" name="organizacion" defaultValue="dias">
          {Object.entries(ORGANIZACIONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Selector>
        <Selector etiqueta="Partir de una plantilla (opcional)" name="desde" defaultValue="">
          <option value="">Rutina vacía</option>
          {(plantillas ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </Selector>
        <p className="text-xs text-white/50">Si partes de una plantilla, se crea una copia: la plantilla original no cambia.</p>
      </FormularioAccion>
    </div>
  );
}
