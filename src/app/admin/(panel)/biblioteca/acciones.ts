"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mensajeDeError, type Resultado } from "@/lib/acciones";
import { exigirAdmin } from "@/lib/auth";

const uuid = z.string().uuid();
const corto = (max: number) => z.string().trim().max(max);
const idCatalogo = z.coerce.number().int().positive();

const esquema = z.object({
  id: z.union([uuid, z.literal("")]),
  nombre: z.string().trim().min(2, "Escribe el nombre").max(120),
  categoria_id: idCatalogo,
  musculo_principal_id: idCatalogo,
  equipamiento_id: idCatalogo,
  fase_excentrica: corto(500),
  fase_concentrica: corto(500),
  instrucciones: corto(3000),
  errores_frecuentes: corto(2000),
  respiracion: corto(500),
  indicaciones: corto(2000),
  ficha_revisada: z.enum(["si", "no"]).default("no"),
});

export async function guardarEjercicio(_p: Resultado, fd: FormData): Promise<Resultado> {
  const r = esquema.safeParse({ ...Object.fromEntries(fd), ficha_revisada: fd.get("ficha_revisada") ? "si" : "no" });
  if (!r.success) return { error: r.error.issues[0].message };
  const secundarios = fd.getAll("secundarios").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const { supabase } = await exigirAdmin();
  const { id, ficha_revisada, ...datos } = r.data;
  const fila = { ...datos, ficha_revisada: ficha_revisada === "si" };

  let ejercicioId = id;
  if (id) {
    const { error } = await supabase.from("ejercicios").update(fila).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Ya existe un ejercicio con ese nombre." : mensajeDeError(error) };
  } else {
    const { data, error } = await supabase.from("ejercicios").insert(fila).select("id").single();
    if (error || !data) return { error: error?.code === "23505" ? "Ya existe un ejercicio con ese nombre." : mensajeDeError(error) };
    ejercicioId = data.id;
  }
  await supabase.from("ejercicio_musculos_secundarios").delete().eq("ejercicio_id", ejercicioId);
  const sec = secundarios.filter((g) => g !== r.data.musculo_principal_id);
  if (sec.length) {
    await supabase.from("ejercicio_musculos_secundarios").insert(sec.map((g) => ({ ejercicio_id: ejercicioId, grupo_id: g })));
  }
  revalidatePath("/admin/biblioteca");
  if (!id) redirect(`/admin/biblioteca/${ejercicioId}`);
  revalidatePath(`/admin/biblioteca/${ejercicioId}`);
  return { ok: "Ejercicio guardado." };
}

export async function alternarFavorito(_p: Resultado, fd: FormData): Promise<Resultado> {
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Ejercicio no válido" };
  const { supabase, user } = await exigirAdmin();
  const { data } = await supabase.from("ejercicio_favoritos").select("ejercicio_id").eq("ejercicio_id", id.data).eq("usuario_id", user.id).maybeSingle();
  const { error } = data
    ? await supabase.from("ejercicio_favoritos").delete().eq("ejercicio_id", id.data).eq("usuario_id", user.id)
    : await supabase.from("ejercicio_favoritos").insert({ ejercicio_id: id.data });
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/admin/biblioteca/${id.data}`);
  revalidatePath("/admin/biblioteca");
  return { ok: data ? "Quitado de favoritos." : "Añadido a favoritos." };
}

export async function cambiarArchivado(_p: Resultado, fd: FormData): Promise<Resultado> {
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "Ejercicio no válido" };
  const archivar = fd.get("archivar") === "si";
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("ejercicios").update({ archivado: archivar }).eq("id", id.data);
  if (error) return { error: mensajeDeError(error) };
  revalidatePath(`/admin/biblioteca/${id.data}`);
  revalidatePath("/admin/biblioteca");
  return { ok: archivar ? "Ejercicio archivado. Las rutinas que lo usan no cambian." : "Ejercicio restaurado." };
}

const TIPOS = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function subirFoto(_p: Resultado, fd: FormData): Promise<Resultado> {
  const id = uuid.safeParse(fd.get("id"));
  const n = fd.get("numero") === "2" ? 2 : 1;
  const archivo = fd.get("foto");
  const fuente = String(fd.get("fuente") ?? "").trim().slice(0, 300);
  const ejemplo = fd.get("ejemplo") === "si";
  if (!id.success) return { error: "Ejercicio no válido" };
  if (!(archivo instanceof File) || archivo.size === 0) return { error: "Elige una foto" };
  if (!TIPOS.has(archivo.type)) return { error: "La foto debe ser JPG, PNG o WebP" };
  if (archivo.size > 3_000_000) return { error: "La foto es demasiado grande" };
  if (ejemplo && !fuente) return { error: "Indica la fuente y la licencia de la foto de ejemplo" };
  const { supabase } = await exigirAdmin();
  const ext = archivo.type === "image/png" ? "png" : archivo.type === "image/webp" ? "webp" : "jpg";
  const ruta = `${id.data}/foto${n}-${Date.now()}.${ext}`;
  const { error: e1 } = await supabase.storage.from("ejercicios").upload(ruta, archivo, { contentType: archivo.type });
  if (e1) return { error: "No se pudo subir la foto." };
  const { data: previo } = await supabase.from("ejercicios").select(`foto${n}_ruta`).eq("id", id.data).single();
  const cambios: Record<string, unknown> = { [`foto${n}_ruta`]: ruta, [`foto${n}_fuente`]: fuente || null };
  if (ejemplo) cambios.fotos_de_ejemplo = true;
  const { error: e2 } = await supabase.from("ejercicios").update(cambios).eq("id", id.data);
  if (e2) return { error: mensajeDeError(e2) };
  const anterior = (previo as Record<string, string | null> | null)?.[`foto${n}_ruta`];
  if (anterior) await supabase.storage.from("ejercicios").remove([anterior]);
  revalidatePath(`/admin/biblioteca/${id.data}`);
  return { ok: "Foto guardada." };
}

export async function quitarFoto(_p: Resultado, fd: FormData): Promise<Resultado> {
  const id = uuid.safeParse(fd.get("id"));
  const n = fd.get("numero") === "2" ? 2 : 1;
  if (!id.success) return { error: "Ejercicio no válido" };
  const { supabase } = await exigirAdmin();
  const { data } = await supabase.from("ejercicios").select("foto1_ruta, foto2_ruta").eq("id", id.data).single();
  const ruta = n === 1 ? data?.foto1_ruta : data?.foto2_ruta;
  await supabase.from("ejercicios").update({ [`foto${n}_ruta`]: null, [`foto${n}_fuente`]: null }).eq("id", id.data);
  if (ruta) await supabase.storage.from("ejercicios").remove([ruta]);
  revalidatePath(`/admin/biblioteca/${id.data}`);
  return { ok: "Foto quitada." };
}
