import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioAccion } from "@/components/formulario-accion";
import { VistaRutina } from "@/components/vista-rutina";
import { exigirAdmin } from "@/lib/auth";
import { formatearFecha, formatearHora } from "@/lib/fechas";
import { leerContenido } from "@/lib/rutinas/modelo";
import { usarVersionComoBorrador } from "../../../acciones";

export default async function VersionRutina({ params }: { params: Promise<{ id: string; v: string }> }) {
  const { id, v } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[0-9a-f-]{36}$/.test(v)) notFound();
  const { supabase } = await exigirAdmin();
  const { data: ver } = await supabase.from("rutina_versiones").select("*").eq("id", v).eq("rutina_id", id).maybeSingle();
  if (!ver) notFound();
  const f = new Date(ver.publicada_en);
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/admin/rutinas/${id}`} className="text-sm text-white/60">← Volver al editor</Link>
      <div>
        <h1 className="text-xl font-semibold">{ver.nombre}</h1>
        <p className="text-sm text-white/60">Versión {ver.numero} · publicada el {formatearFecha(f)} a las {formatearHora(f)} · solo lectura</p>
      </div>
      <VistaRutina contenido={leerContenido(ver.contenido)} />
      <FormularioAccion accion={usarVersionComoBorrador} textoBoton="Cargar esta versión en el borrador" variante="secundario">
        <input type="hidden" name="version" value={v} />
        <input type="hidden" name="rutina" value={id} />
        <p className="text-xs text-white/60">Reemplaza el borrador actual por esta versión. El alumno no ve nada hasta que publiques.</p>
      </FormularioAccion>
    </div>
  );
}
