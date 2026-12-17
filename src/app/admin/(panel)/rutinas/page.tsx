import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { formatearFecha } from "@/lib/fechas";
import { ESTADOS_RUTINA, type EstadoRutina } from "@/lib/rutinas/modelo";

export default async function Rutinas({ searchParams }: { searchParams: Promise<{ archivadas?: string }> }) {
  const { supabase } = await exigirAdmin();
  const verArchivadas = (await searchParams).archivadas === "1";
  let consulta = supabase
    .from("rutinas")
    .select("id, nombre, estado, cambios_sin_publicar, actualizado_en, alumno_id, alumnos(nombres, apellidos)")
    .order("actualizado_en", { ascending: false });
  if (!verArchivadas) consulta = consulta.neq("estado", "archivada");
  const { data } = await consulta;
  const filas = (data ?? []) as unknown as {
    id: string; nombre: string; estado: EstadoRutina; cambios_sin_publicar: boolean; actualizado_en: string;
    alumno_id: string | null; alumnos: { nombres: string; apellidos: string } | null;
  }[];
  const plantillas = filas.filter((f) => !f.alumno_id);
  const deAlumnos = filas.filter((f) => f.alumno_id);

  const Fila = ({ f }: { f: (typeof filas)[number] }) => (
    <li>
      <Link href={`/admin/rutinas/${f.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-white/[0.03]">
        <span className="flex-1">
          <span className="block text-sm">{f.nombre}</span>
          <span className="block text-xs text-white/50">
            {f.alumnos ? `${f.alumnos.nombres} ${f.alumnos.apellidos} · ` : ""}editada {formatearFecha(new Date(f.actualizado_en))}
            {f.estado === "publicada" && f.cambios_sin_publicar ? " · cambios sin publicar" : ""}
          </span>
        </span>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS_RUTINA[f.estado].clase}`}>{ESTADOS_RUTINA[f.estado].texto}</span>
      </Link>
    </li>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Rutinas</h1>
        <div className="flex gap-2">
          <Link href="/admin/rutinas/nueva?plantilla=1" className="rounded-xl border border-white/20 px-3 py-2 text-sm">+ Plantilla</Link>
          <Link href="/admin/rutinas/nueva" className="rounded-xl bg-verde px-3 py-2 text-sm font-semibold text-negro">+ Rutina</Link>
        </div>
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-white/70">Rutinas de alumnos</h2>
        {deAlumnos.length ? (
          <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">{deAlumnos.map((f) => <Fila key={f.id} f={f} />)}</ul>
        ) : <p className="text-sm text-white/50">Todavía no hay rutinas de alumnos.</p>}
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-white/70">Plantillas generales</h2>
        {plantillas.length ? (
          <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">{plantillas.map((f) => <Fila key={f.id} f={f} />)}</ul>
        ) : <p className="text-sm text-white/50">Todavía no hay plantillas.</p>}
      </section>
      <Link href={verArchivadas ? "/admin/rutinas" : "/admin/rutinas?archivadas=1"} className="text-center text-sm text-white/50">
        {verArchivadas ? "Ocultar archivadas" : "Ver también archivadas"}
      </Link>
    </div>
  );
}
