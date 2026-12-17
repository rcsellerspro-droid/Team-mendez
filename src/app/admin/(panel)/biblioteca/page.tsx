import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { leerCatalogos, nombreDe } from "@/lib/biblioteca/catalogos";
import { normalizarBusqueda } from "@/lib/texto";

type Filtros = { q?: string; grupo?: string; equipo?: string; cat?: string; fav?: string; archivados?: string };

const claseSelect = "rounded-xl border border-white/15 bg-[#111] px-2 py-2.5 text-sm text-blanco outline-none focus:border-verde";

export default async function Biblioteca({ searchParams }: { searchParams: Promise<Filtros> }) {
  const { supabase, user } = await exigirAdmin();
  const f = await searchParams;
  const q = normalizarBusqueda(f.q ?? "");
  const num = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
  const grupo = num(f.grupo);
  const equipo = num(f.equipo);
  const cat = num(f.cat);
  const soloFav = f.fav === "1";
  const verArchivados = f.archivados === "1";

  const catalogos = await leerCatalogos(supabase);
  const { data: favs } = await supabase.from("ejercicio_favoritos").select("ejercicio_id").eq("usuario_id", user.id);
  const favoritos = new Set((favs ?? []).map((x) => x.ejercicio_id));

  let consulta = supabase
    .from("ejercicios")
    .select("id, nombre, categoria_id, musculo_principal_id, equipamiento_id, ficha_revisada, archivado, foto1_ruta")
    .eq("archivado", verArchivados)
    .order("nombre");
  if (q) consulta = consulta.ilike("busqueda", `%${q}%`);
  if (grupo) consulta = consulta.eq("musculo_principal_id", grupo);
  if (equipo) consulta = consulta.eq("equipamiento_id", equipo);
  if (cat) consulta = consulta.eq("categoria_id", cat);
  if (soloFav) consulta = consulta.in("id", favoritos.size ? [...favoritos] : ["00000000-0000-0000-0000-000000000000"]);
  const { data } = await consulta;
  const ejercicios = data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Biblioteca</h1>
        <Link href="/admin/biblioteca/nuevo" className="rounded-xl bg-verde px-3 py-2 text-sm font-semibold text-negro">+ Ejercicio</Link>
      </div>
      <form className="flex flex-col gap-2">
        <input name="q" defaultValue={f.q ?? ""} placeholder="Buscar ejercicio (ej. “sentad”)" className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-base outline-none focus:border-verde" />
        <div className="grid grid-cols-3 gap-2">
          <select name="grupo" defaultValue={f.grupo ?? ""} className={claseSelect} aria-label="Grupo muscular">
            <option value="">Músculo</option>
            {catalogos.grupos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <select name="equipo" defaultValue={f.equipo ?? ""} className={claseSelect} aria-label="Equipamiento">
            <option value="">Equipo</option>
            {catalogos.equipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <select name="cat" defaultValue={f.cat ?? ""} className={claseSelect} aria-label="Categoría">
            <option value="">Categoría</option>
            {catalogos.categorias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="fav" value="1" defaultChecked={soloFav} className="accent-verde" /> Solo favoritos</label>
          <label className="flex items-center gap-2 text-white/60"><input type="checkbox" name="archivados" value="1" defaultChecked={verArchivados} className="accent-verde" /> Archivados</label>
          <button className="rounded-xl border border-white/20 px-4 py-2">Filtrar</button>
        </div>
      </form>
      <p className="text-xs text-white/50">{ejercicios.length} ejercicios</p>
      <ul className="flex flex-col divide-y divide-white/10 rounded-2xl border border-white/10">
        {ejercicios.map((e) => (
          <li key={e.id}>
            <Link href={`/admin/biblioteca/${e.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-white/[0.03]">
              <span className="flex-1">
                <span className="block text-sm">
                  {favoritos.has(e.id) ? <span className="text-verde" aria-label="Favorito">★ </span> : null}
                  {e.nombre}
                </span>
                <span className="block text-xs text-white/50">
                  {nombreDe(catalogos.grupos, e.musculo_principal_id)} · {nombreDe(catalogos.equipos, e.equipamiento_id)} · {nombreDe(catalogos.categorias, e.categoria_id)}
                </span>
              </span>
              {!e.ficha_revisada ? <span className="whitespace-nowrap rounded-full bg-amber-400/10 px-2 py-0.5 text-[11px] text-amber-300">Ficha por completar</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
