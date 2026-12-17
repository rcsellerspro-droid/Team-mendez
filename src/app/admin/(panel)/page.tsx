import Link from "next/link";
import { Avatar, InsigniaEstado } from "@/components/estado";
import { Tarjeta } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import type { Estado } from "@/lib/etiquetas";
import { isoAFechaVisible } from "@/lib/fechas";

type Fila = {
  id: string;
  nombres: string;
  apellidos: string;
  estado: Estado;
  fecha_vencimiento: string | null;
  creado_en: string;
  foto_perfil_ruta: string | null;
};

export default async function PanelInicio() {
  const { supabase } = await exigirAdmin();
  const { data } = await supabase
    .from("v_alumnos_admin")
    .select("id, nombres, apellidos, estado, fecha_vencimiento, creado_en, foto_perfil_ruta");
  const alumnos = (data ?? []) as Fila[];

  const contar = (e: Estado) => alumnos.filter((a) => a.estado === e).length;
  const activos = contar("activa") + contar("proxima_a_vencer");
  const proximos = alumnos
    .filter((a) => a.estado === "proxima_a_vencer" || a.estado === "vencida")
    .sort((a, b) => (a.fecha_vencimiento ?? "").localeCompare(b.fecha_vencimiento ?? ""));
  const ultimos = [...alumnos].sort((a, b) => b.creado_en.localeCompare(a.creado_en)).slice(0, 5);

  const cifras = [
    { texto: "Total de alumnos", valor: alumnos.length },
    { texto: "Activos", valor: activos },
    { texto: "Próximos a vencer", valor: contar("proxima_a_vencer") },
    { texto: "Vencidos", valor: contar("vencida") },
  ];

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-semibold">Panel</h1>
      <div className="grid grid-cols-2 gap-3">
        {cifras.map((c) => (
          <Tarjeta key={c.texto}>
            <p className="text-xs text-white/60">{c.texto}</p>
            <p className="mt-1 text-3xl font-bold">{c.valor}</p>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta>
        <h2 className="mb-3 font-semibold">Vencimientos a atender</h2>
        {proximos.length === 0 ? (
          <p className="text-sm text-white/50">Ningún alumno vence en los próximos 3 días.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-white/10">
            {proximos.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/alumnos/${a.id}`} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="text-sm">{a.nombres} {a.apellidos}</span>
                  <span className="flex items-center gap-2 text-xs text-white/60">
                    {a.fecha_vencimiento ? isoAFechaVisible(a.fecha_vencimiento) : ""}
                    <InsigniaEstado estado={a.estado} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta>
        <h2 className="mb-3 font-semibold">Últimos alumnos incorporados</h2>
        <ul className="flex flex-col divide-y divide-white/10">
          {ultimos.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/alumnos/${a.id}`} className="flex items-center gap-3 py-2.5">
                <Avatar nombre={`${a.nombres} ${a.apellidos}`} />
                <span className="text-sm">{a.nombres} {a.apellidos}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  );
}
