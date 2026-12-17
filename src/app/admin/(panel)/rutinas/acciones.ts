"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mensajeDeError, type Resultado } from "@/lib/acciones";
import { exigirAdmin } from "@/lib/auth";
import { esquemaContenido } from "@/lib/rutinas/modelo";

const uuid = z.string().uuid();
const organizacion = z.enum(["dias", "sesiones", "mixta"]);
const nombre = z.string().trim().min(2, "Escribe el nombre de la rutina").max(120);

function refrescar(id?: string) {
  revalidatePath("/admin/rutinas");
  if (id) revalidatePath(`/admin/rutinas/${id}`);
}

export async function crearRutina(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = z
    .object({ nombre, organizacion, alumnoId: z.union([uuid, z.literal("")]), desde: z.union([uuid, z.literal("")]) })
    .safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  let id: string | undefined;
  if (r.data.desde) {
    const { data, error } = await supabase.rpc("copiar_rutina", {
      p_origen: r.data.desde, p_alumnos: r.data.alumnoId ? [r.data.alumnoId] : [], p_nombre: r.data.nombre,
    });
    if (error) return { error: mensajeDeError(error) };
    id = (data as string[])[0];
  } else {
    const { data, error } = await supabase
      .from("rutinas")
      .insert({ nombre: r.data.nombre, organizacion: r.data.organizacion, alumno_id: r.data.alumnoId || null })
      .select("id")
      .single();
    if (error || !data) return { error: mensajeDeError(error) };
    id = data.id;
  }
  refrescar();
  redirect(`/admin/rutinas/${id}`);
}

export async function guardarBorrador(
  id: string,
  datos: { nombre: string; organizacion: string; contenido: unknown },
): Promise<Resultado> {
  const r = z.object({ id: uuid, nombre, organizacion, contenido: esquemaContenido }).safeParse({ id, ...datos });
  if (!r.success) return { error: r.error.issues[0].message };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase
    .from("rutinas")
    .update({ nombre: r.data.nombre, organizacion: r.data.organizacion, contenido: r.data.contenido })
    .eq("id", id);
  if (error) return { error: mensajeDeError(error) };
  refrescar(id);
  return { ok: "Borrador guardado. El alumno todavía no lo ve." };
}

export async function publicar(id: string): Promise<Resultado> {
  if (!uuid.safeParse(id).success) return { error: "Rutina no válida" };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("publicar_rutina", { p_rutina: id });
  if (error) return { error: mensajeDeError(error) };
  refrescar(id);
  return { ok: "Publicada. El alumno ya ve esta versión y recibió una notificación." };
}

export async function copiarRutina(_p: Resultado, fd: FormData): Promise<Resultado> {
  const origen = uuid.safeParse(fd.get("origen"));
  if (!origen.success) return { error: "Rutina no válida" };
  const alumnos = fd.getAll("alumnos").map(String).filter((x) => uuid.safeParse(x).success);
  const comoPlantilla = fd.get("plantilla") === "si";
  if (!comoPlantilla && alumnos.length === 0) return { error: "Elige al menos un alumno o marca “como plantilla”." };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("copiar_rutina", { p_origen: origen.data, p_alumnos: comoPlantilla ? [] : alumnos });
  if (error) return { error: mensajeDeError(error) };
  refrescar();
  return {
    ok: comoPlantilla
      ? "Se creó una plantilla nueva."
      : `Se crearon ${alumnos.length} copia(s) en borrador. Personaliza cada una y publícala.`,
  };
}

export async function archivarRutina(_p: Resultado, fd: FormData): Promise<Resultado> {
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Rutina no válida" };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("archivar_rutina", { p_rutina: id.data });
  if (error) return { error: mensajeDeError(error) };
  refrescar(id.data);
  return { ok: "Rutina archivada. Sus versiones siguen en el historial del alumno." };
}

export async function usarVersionComoBorrador(_p: Resultado, fd: FormData): Promise<Resultado> {
  const v = uuid.safeParse(fd.get("version"));
  const rutina = uuid.safeParse(fd.get("rutina"));
  if (!v.success || !rutina.success) return { error: "Versión no válida" };
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.rpc("restaurar_version_en_borrador", { p_version: v.data });
  if (error) return { error: mensajeDeError(error) };
  refrescar(rutina.data);
  redirect(`/admin/rutinas/${rutina.data}`);
}
