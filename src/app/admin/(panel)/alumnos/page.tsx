import Link from "next/link";
import { Avatar, InsigniaEstado } from "@/components/estado";
import { exigirAdmin } from "@/lib/auth";
import type { Estado } from "@/lib/etiquetas";

type Fila = { id: string; nombres: string; apellidos: string; estado: Estado; foto_perfil_ruta: string | null };

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export default async function ListaAlumnos({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { supabase } = await exigirAdmin();
  const q = normalizar((await searchParams).q ?? "").slice(0, 80);

  let consulta = supabase
    .from("v_alumnos_admin")
    .select("id, nombres, apellidos, estado, foto_perfil_ruta")
    .order("apellidos")
    .order("nombres");
  if (q) {
    // Búsqueda parcial sin acentos: "sanch" encuentra "Sánchez".
    const patron = `%${q.replace(/[%_\\]/g, "")}%`;
    consulta = consulta.ilike("busqueda", patron);
  }
  const { data } = await consulta;
  const alumnos = (data ?? []) as Fila[];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Alumnos</h1>
        <Link href="/admin/alumnos/nuevo" className="rounded-xl bg-verde px-3 py-2 text-sm font-semibold text-negro">
          + Nuevo
        </Link>
      </div>
      <form className="flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar por nombre o apellido"
          className="flex-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-base outline-none focus:border-verde"
        />
        <button className="rounded-xl border border-white/20 px-4 text-sm">Buscar</button>
      </form>
      {alumnos.length === 0 ? (
        <p className="text-sm text-white/50">No hay alumnos que coincidan.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">
          {alumnos.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/alumnos/${a.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-white/[0.03]">
                <Avatar nombre={`${a.nombres} ${a.apellidos}`} />
                <span className="flex-1 text-sm">
                  {a.nombres} <span className="font-semibold">{a.apellidos}</span>
                </span>
                <InsigniaEstado estado={a.estado} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
