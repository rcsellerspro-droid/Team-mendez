import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioAccion, Desplegable } from "@/components/formulario-accion";
import { Tarjeta } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";
import { formatearFecha, formatearHora } from "@/lib/fechas";
import { ESTADOS_RUTINA, leerContenido, type EstadoRutina, type Organizacion } from "@/lib/rutinas/modelo";
import { archivarRutina, copiarRutina } from "../acciones";
import { EditorRutina, type EjercicioBiblioteca } from "./editor";

const normal = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default async function PaginaRutina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await exigirAdmin();
  const { data: r } = await supabase.from("rutinas").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();

  const [{ data: ej }, { data: favs }, { data: grupos }, { data: equipos }, { data: versiones }, { data: alumnos }, alumno] = await Promise.all([
    supabase.from("ejercicios").select("id, nombre, musculo_principal_id, equipamiento_id, busqueda").eq("archivado", false).order("nombre"),
    supabase.from("ejercicio_favoritos").select("ejercicio_id").eq("usuario_id", user.id),
    supabase.from("grupos_musculares").select("id, nombre"),
    supabase.from("equipamientos").select("id, nombre"),
    supabase.from("rutina_versiones").select("id, numero, publicada_en").eq("rutina_id", id).order("numero", { ascending: false }),
    supabase.from("alumnos").select("id, nombres, apellidos, inactivo").order("apellidos"),
    r.alumno_id ? supabase.from("alumnos").select("id, nombres, apellidos").eq("id", r.alumno_id).single().then((x) => x.data) : Promise.resolve(null),
  ]);
  const fav = new Set((favs ?? []).map((f) => f.ejercicio_id));
  const nombreG = new Map((grupos ?? []).map((g) => [g.id, g.nombre]));
  const nombreE = new Map((equipos ?? []).map((g) => [g.id, g.nombre]));
  const biblioteca: EjercicioBiblioteca[] = (ej ?? []).map((e) => ({
    id: e.id, nombre: e.nombre, busqueda: normal(e.nombre),
    grupo: nombreG.get(e.musculo_principal_id) ?? "—", equipo: nombreE.get(e.equipamiento_id) ?? "—", favorito: fav.has(e.id),
  }));
  const estado = r.estado as EstadoRutina;
  const activa = versiones?.find((v) => v.id === r.version_activa_id);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/rutinas" className="text-sm text-white/60">← Rutinas</Link>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ESTADOS_RUTINA[estado].clase}`}>{ESTADOS_RUTINA[estado].texto}</span>
        {alumno ? (
          <Link href={`/admin/alumnos/${alumno.id}`} className="text-white/70">Alumno: <span className="text-blanco">{alumno.nombres} {alumno.apellidos}</span></Link>
        ) : (
          <span className="text-white/70">Plantilla general (no pertenece a ningún alumno)</span>
        )}
        {activa ? <span className="text-white/50">· El alumno ve la versión {activa.numero}</span> : null}
      </div>

      <EditorRutina
        rutinaId={id}
        inicial={{ nombre: r.nombre, organizacion: r.organizacion as Organizacion, contenido: leerContenido(r.contenido) }}
        ejercicios={biblioteca}
        esPlantilla={!r.alumno_id}
        estado={estado}
        cambiosSinPublicar={r.cambios_sin_publicar}
      />

      <Tarjeta className="flex flex-col gap-3">
        <h2 className="font-semibold">Más acciones</h2>
        <Desplegable titulo={r.alumno_id ? "Copiar a otros alumnos o como plantilla" : "Asignar a uno o varios alumnos"}>
          <FormularioAccion accion={copiarRutina} textoBoton="Crear copias" variante="secundario">
            <input type="hidden" name="origen" value={id} />
            <p className="text-xs text-white/60">Se copia lo guardado en el borrador. Cada copia es independiente: puedes personalizarla sin cambiar esta.</p>
            <div className="flex max-h-60 flex-col gap-1 overflow-y-auto rounded-xl border border-white/10 p-2">
              {(alumnos ?? []).filter((a) => !a.inactivo && a.id !== r.alumno_id).map((a) => (
                <label key={a.id} className="flex items-center gap-2 py-1 text-sm">
                  <input type="checkbox" name="alumnos" value={a.id} className="accent-verde" /> {a.nombres} {a.apellidos}
                </label>
              ))}
            </div>
            {r.alumno_id ? (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="plantilla" value="si" className="accent-verde" /> Guardar una copia como plantilla general</label>
            ) : null}
          </FormularioAccion>
        </Desplegable>

        {!r.alumno_id ? (
          <Desplegable titulo="Duplicar plantilla">
            <FormularioAccion accion={copiarRutina} textoBoton="Duplicar" variante="secundario">
              <input type="hidden" name="origen" value={id} />
              <input type="hidden" name="plantilla" value="si" />
              <p className="text-xs text-white/60">Crea otra plantilla igual para modificarla sin tocar esta.</p>
            </FormularioAccion>
          </Desplegable>
        ) : null}

        <Desplegable titulo={`Versiones publicadas (${versiones?.length ?? 0})`}>
          {versiones?.length ? (
            <ul className="flex flex-col divide-y divide-white/10 text-sm">
              {versiones.map((v) => {
                const f = new Date(v.publicada_en);
                return (
                  <li key={v.id}>
                    <Link href={`/admin/rutinas/${id}/versiones/${v.id}`} className="flex justify-between py-2">
                      <span>Versión {v.numero}{v.id === r.version_activa_id ? " · actual" : ""}</span>
                      <span className="text-white/50">{formatearFecha(f)} {formatearHora(f)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-white/50">Todavía no se publicó.</p>
          )}
        </Desplegable>

        {estado !== "archivada" ? (
          <Desplegable titulo="Archivar rutina">
            <FormularioAccion accion={archivarRutina} textoBoton="Archivar" variante="secundario">
              <input type="hidden" name="id" value={id} />
              <p className="text-xs text-white/60">
                {r.alumno_id ? "El alumno deja de tenerla como rutina actual; sus versiones quedan en su historial." : "La plantilla deja de aparecer al crear rutinas."}
              </p>
            </FormularioAccion>
          </Desplegable>
        ) : null}
      </Tarjeta>
    </div>
  );
}
