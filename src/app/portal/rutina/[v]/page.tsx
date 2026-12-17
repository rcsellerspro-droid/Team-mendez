import Link from "next/link";
import { notFound } from "next/navigation";
import { VistaRutina } from "@/components/vista-rutina";
import { exigirAlumno } from "@/lib/auth";
import { formatearFecha } from "@/lib/fechas";
import { fichasParaAlumno } from "@/lib/rutinas/portal";
import { leerContenido, SECCIONES } from "@/lib/rutinas/modelo";

export default async function VersionAnterior({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  if (!/^[0-9a-f-]{36}$/.test(v)) notFound();
  const { supabase } = await exigirAlumno();
  // RLS: solo devuelve versiones de sus propias rutinas.
  const { data: ver } = await supabase.from("rutina_versiones").select("nombre, numero, publicada_en, contenido").eq("id", v).maybeSingle();
  if (!ver) notFound();
  const contenido = leerContenido(ver.contenido);
  const ids = [...new Set(contenido.dias.flatMap((d) => SECCIONES.flatMap((s) => d.secciones[s.clave].flatMap((g) => g.items.map((i) => i.ejercicio_id)))))];
  const fichas = await fichasParaAlumno(supabase, ids);
  return (
    <div className="flex flex-col gap-4">
      <Link href="/portal/rutina" className="text-sm text-white/60">← Mi rutina</Link>
      <div>
        <h1 className="text-xl font-semibold">{ver.nombre}</h1>
        <p className="text-sm text-white/60">Versión {ver.numero} del {formatearFecha(new Date(ver.publicada_en))} · solo consulta</p>
      </div>
      <VistaRutina contenido={contenido} fichas={fichas} />
    </div>
  );
}
