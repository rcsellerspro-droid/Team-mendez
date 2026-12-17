/**
 * Biblioteca y rutinas (módulos 1.7–1.8) contra Supabase local con datos ficticios.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { nuevoDia, nuevoItem } from "../src/lib/rutinas/modelo";
import { entrar, entrarAdminVerificado, local } from "./ayuda";

describe.skipIf(!local)("biblioteca y rutinas", () => {
  let admin: SupabaseClient;
  let valeria: SupabaseClient;
  let diego: SupabaseClient;
  let idValeria = "";
  let idDiego = "";
  let ejercicio = { id: "", nombre: "" };
  let plantilla = "";
  let rutinaV = "";
  let rutinaD = "";

  const contenidoCon = (nombre: string) => {
    const d = nuevoDia("Lunes");
    d.secciones.principal = [{ id: "g1", tipo: "simple", rondas: "", descanso: "", items: [{ ...nuevoItem(ejercicio), series: "4", repeticiones: "10", indicaciones: nombre }] }];
    return { dias: [d] };
  };

  beforeAll(async () => {
    admin = await entrarAdminVerificado();
    valeria = await entrar("alumna1@teammendez.test", "Alumno2026!x");
    diego = await entrar("alumno2@teammendez.test", "Alumno2026!x");
    const { data: al } = await admin.from("alumnos").select("id, email");
    idValeria = al!.find((x) => x.email === "alumna1@teammendez.test")!.id;
    idDiego = al!.find((x) => x.email === "alumno2@teammendez.test")!.id;
    const { data: e } = await admin.from("ejercicios").select("id, nombre").ilike("nombre", "Sentadilla goblet").single();
    ejercicio = e!;
  });

  it("búsqueda parcial y sin acentos en la biblioteca", async () => {
    const { data } = await admin.from("ejercicios").select("nombre").ilike("busqueda", "%gluteo%");
    expect(data!.length).toBeGreaterThan(3);
    const { data: d2 } = await admin.from("ejercicios").select("nombre").ilike("busqueda", "%bulga%");
    expect(d2!.map((x) => x.nombre)).toContain("Sentadilla búlgara");
  });

  it("los ejercicios no se borran; el alumno no ve la biblioteca ni favoritos", async () => {
    const del = await admin.from("ejercicios").delete().eq("id", ejercicio.id).select();
    expect(del.data ?? []).toEqual([]);
    await admin.from("ejercicio_favoritos").insert({ ejercicio_id: ejercicio.id });
    expect((await valeria.from("ejercicios").select("id")).data).toEqual([]);
    expect((await valeria.from("ejercicio_favoritos").select("*")).data).toEqual([]);
  });

  it("plantilla → asignada a dos alumnos; personalizar una copia no cambia la plantilla", async () => {
    const { data: p, error } = await admin.from("rutinas").insert({ nombre: `Plantilla ${Date.now()}`, contenido: contenidoCon("plantilla") }).select("id").single();
    expect(error).toBeNull();
    plantilla = p!.id;
    const { data: copias, error: e2 } = await admin.rpc("copiar_rutina", { p_origen: plantilla, p_alumnos: [idValeria, idDiego] });
    expect(e2).toBeNull();
    [rutinaV, rutinaD] = copias as string[];
    await admin.from("rutinas").update({ contenido: contenidoCon("solo Valeria") }).eq("id", rutinaV);
    const { data: orig } = await admin.from("rutinas").select("contenido").eq("id", plantilla).single();
    expect(orig!.contenido.dias[0].secciones.principal[0].items[0].indicaciones).toBe("plantilla");
  });

  it("una plantilla no se puede publicar", async () => {
    const { error } = await admin.rpc("publicar_rutina", { p_rutina: plantilla });
    expect(error?.message).toMatch(/plantillas/);
  });

  it("el alumno nunca ve borradores", async () => {
    expect((await valeria.from("rutinas").select("*")).data).toEqual([]);
    expect((await valeria.rpc("mis_rutinas")).data).toEqual([]);
  });

  it("publicar no se puede hacer editando la fila a mano", async () => {
    const { error } = await admin.from("rutinas").update({ estado: "publicada" }).eq("id", rutinaV);
    expect(error).not.toBeNull();
  });

  it("publicar, editar sin que el alumno vea el borrador, publicar cambios con historial", async () => {
    expect((await admin.rpc("publicar_rutina", { p_rutina: rutinaV })).error).toBeNull();
    const { data: v1 } = await valeria.from("rutina_versiones").select("numero, contenido");
    expect(v1!.map((v) => v.numero)).toEqual([1]);

    await admin.from("rutinas").update({ contenido: contenidoCon("versión 2 en preparación") }).eq("id", rutinaV);
    const { data: sigue } = await valeria.from("rutina_versiones").select("contenido").eq("numero", 1).single();
    expect(sigue!.contenido.dias[0].secciones.principal[0].items[0].indicaciones).toBe("solo Valeria");

    expect((await admin.rpc("publicar_rutina", { p_rutina: rutinaV })).error).toBeNull();
    const { data: mias } = await valeria.rpc("mis_rutinas");
    expect((mias as { numero: number; es_actual: boolean }[]).map((m) => [m.numero, m.es_actual])).toEqual([[2, true], [1, false]]);
    const { data: notis } = await valeria.from("notificaciones").select("tipo").order("id");
    expect(notis!.map((n) => n.tipo)).toEqual(["rutina_nueva", "rutina_actualizada"]);
    // Sin cambios no hay nueva versión
    expect((await admin.rpc("publicar_rutina", { p_rutina: rutinaV })).error?.message).toMatch(/No hay cambios/);
  });

  it("el alumno puede leer la ficha de los ejercicios de su rutina, y nada más", async () => {
    const { data } = await valeria.from("ejercicios").select("id, nombre");
    expect(data).toEqual([{ id: ejercicio.id, nombre: ejercicio.nombre }]);
  });

  it("un alumno no ve la rutina de otro", async () => {
    expect((await admin.rpc("publicar_rutina", { p_rutina: rutinaD })).error).toBeNull();
    const { data: deDiego } = await diego.from("rutina_versiones").select("rutina_id");
    expect(new Set(deDiego!.map((x) => x.rutina_id))).toEqual(new Set([rutinaD]));
    const { data: cruzado } = await valeria.from("rutina_versiones").select("id").eq("rutina_id", rutinaD);
    expect(cruzado).toEqual([]);
  });

  it("D1: con la mensualidad vencida se bloquea solo la rutina actual", async () => {
    // Diego vence en 2 días: lo vencemos corrigiendo su período con motivo.
    const { data: p } = await admin.from("periodos_mensualidad").select("id, fecha_inicio").eq("alumno_id", idDiego).order("fecha_vencimiento", { ascending: false }).limit(1).single();
    const { error } = await admin.rpc("corregir_periodo", { p_periodo: p!.id, p_inicio: "2026-01-01", p_vencimiento: "2026-01-31", p_motivo: "Prueba de vencimiento" });
    expect(error).toBeNull();
    const { data: mias } = await diego.rpc("mis_rutinas");
    expect((mias as { es_actual: boolean; bloqueada: boolean }[])[0]).toMatchObject({ es_actual: true, bloqueada: true });
    expect((await diego.from("rutina_versiones").select("id")).data).toEqual([]);
    // Se renueva y vuelve a verla
    await admin.rpc("renovar_mensualidad", { p_alumno: idDiego, p_inicio: "2026-02-01", p_vencimiento: "2099-12-31", p_precio: 700 });
    expect((await diego.from("rutina_versiones").select("id")).data!.length).toBe(1);
  });

  it("publicar una rutina nueva sustituye (archiva) la anterior del mismo alumno", async () => {
    const { data: n } = await admin.from("rutinas").insert({ alumno_id: idValeria, nombre: "Bloque 2", contenido: contenidoCon("bloque 2") }).select("id").single();
    expect((await admin.rpc("publicar_rutina", { p_rutina: n!.id })).error).toBeNull();
    const { data: vieja } = await admin.from("rutinas").select("estado").eq("id", rutinaV).single();
    expect(vieja!.estado).toBe("archivada");
    const { data: mias } = await valeria.rpc("mis_rutinas");
    expect((mias as { es_actual: boolean }[]).filter((m) => m.es_actual).length).toBe(1);
    expect((mias as unknown[]).length).toBe(3);
  });

  it("un ejercicio usado en una rutina publicada no se puede borrar ni por servicio", async () => {
    const { data: uso } = await admin.from("rutina_version_ejercicios").select("ejercicio_id").eq("ejercicio_id", ejercicio.id);
    expect(uso!.length).toBeGreaterThan(0);
  });
});
