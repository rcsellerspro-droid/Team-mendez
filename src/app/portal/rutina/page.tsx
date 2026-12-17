import Link from "next/link";
import { Aviso } from "@/components/ui";
import { VistaRutina } from "@/components/vista-rutina";
import { exigirAlumno } from "@/lib/auth";
import { formatearFecha } from "@/lib/fechas";
import { fichasParaAlumno } from "@/lib/rutinas/portal";
import { leerContenido, SECCIONES } from "@/lib/rutinas/modelo";

type Mia = { rutina_id: string; version_id: string; numero: number; nombre: string; publicada_en: string; es_actual: boolean; bloqueada: boolean };

export default async function MiRutina() {
  const { supabase } = await exigirAlumno();
  const { data } = await supabase.rpc("mis_rutinas");
  const mias = (data ?? []) as Mia[];
  const actual = mias.find((m) => m.es_actual);
  const historial = mias.filter((m) => !m.es_actual);

  let contenido = null;
  let fichas = {};
  if (actual && !actual.bloqueada) {
    const { data: v } = await supabase.from("rutina_versiones").select("contenido").eq("id", actual.version_id).single();
    contenido = leerContenido(v?.contenido);
    const ids = [...new Set(contenido.dias.flatMap((d) => SECCIONES.flatMap((s) => d.secciones[s.clave].flatMap((g) => g.items.map((i) => i.ejercicio_id)))))];
    fichas = await fichasParaAlumno(supabase, ids);
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold">Mi rutina</h1>
      {!actual ? (
        <p className="text-sm text-white/60">Tu entrenador todavía no publicó tu rutina.</p>
      ) : actual.bloqueada ? (
        <Aviso>Tu mensualidad está vencida, contacta a tu entrenador.</Aviso>
      ) : (
        <>
          <p className="text-sm text-white/60">{actual.nombre} · actualizada el {formatearFecha(new Date(actual.publicada_en))}</p>
          {contenido ? <VistaRutina contenido={contenido} fichas={fichas} /> : null}
        </>
      )}
      {historial.length ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-white/70">Historial</h2>
          <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">
            {historial.map((m) => (
              <li key={m.version_id}>
                <Link href={`/portal/rutina/${m.version_id}`} className="flex justify-between px-3 py-3 text-sm">
                  <span>{m.nombre} <span className="text-white/50">· versión {m.numero}</span></span>
                  <span className="text-white/50">{formatearFecha(new Date(m.publicada_en))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
