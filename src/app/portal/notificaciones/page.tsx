import Link from "next/link";
import { exigirAlumno } from "@/lib/auth";
import { formatearFecha, formatearHora } from "@/lib/fechas";

export default async function Notificaciones() {
  const { supabase } = await exigirAlumno();
  const { data } = await supabase.from("notificaciones").select("id, titulo, enlace, creada_en, leida_en").order("creada_en", { ascending: false }).limit(50);
  // Al abrir la campana se marcan como leídas (después de leerlas para mostrar cuáles eran nuevas).
  await supabase.rpc("marcar_notificaciones_leidas");
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Notificaciones</h1>
      {!data?.length ? (
        <p className="text-sm text-white/60">No tienes notificaciones.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">
          {data.map((n) => {
            const f = new Date(n.creada_en);
            return (
              <li key={n.id}>
                <Link href={n.enlace ?? "/portal"} className="flex items-center gap-3 px-3 py-3">
                  <span className={`h-2 w-2 rounded-full ${n.leida_en ? "bg-transparent" : "bg-verde"}`} aria-label={n.leida_en ? "Leída" : "Nueva"} />
                  <span className="flex-1 text-sm">{n.titulo}</span>
                  <span className="text-xs text-white/50">{formatearFecha(f)} {formatearHora(f)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
