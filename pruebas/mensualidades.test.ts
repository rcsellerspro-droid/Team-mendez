/**
 * Mensualidades, pagos y horario (módulos 1.3–1.5) contra Supabase local
 * con datos ficticios (npm run db:reset). Cada corrida crea su propio alumno
 * de prueba, así que se puede repetir sin reiniciar la base.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { entrar, entrarAdminVerificado, local } from "./ayuda";

const CONTENEDOR_DB = "supabase_db_team-mendez";

describe.skipIf(!local)("mensualidades, pagos y horario", () => {
  let admin: SupabaseClient;
  let adminSin2fa: SupabaseClient;
  let alumna: SupabaseClient;
  let id = "";
  let periodo = "";

  beforeAll(async () => {
    alumna = await entrar("alumna1@teammendez.test", "Alumno2026!x");
    adminSin2fa = await entrar("entrenador@teammendez.test", "Desarrollo2026!");
    admin = await entrarAdminVerificado();

    const sufijo = Date.now().toString(36);
    const { data: a, error: e1 } = await admin
      .from("alumnos")
      .insert({ nombres: "Prueba", apellidos: `Enero ${sufijo}`, fecha_nacimiento: "1990-01-01", sexo: "F", whatsapp: "70000099", email: `enero.${sufijo}@teammendez.test`, plan: "LUN_VIE" })
      .select("id")
      .single();
    if (e1) throw e1;
    id = a.id;
    await admin.from("precios_alumno").insert({ alumno_id: id, precio_mensual_bs: 800, vigente_desde: "2026-01-01" });
    const { data: p, error: e2 } = await admin
      .from("periodos_mensualidad")
      .insert({ alumno_id: id, fecha_inicio: "2026-01-01", fecha_vencimiento: "2026-01-31" })
      .select("id, precio_bs")
      .single();
    if (e2) throw e2;
    periodo = p.id;
    expect(Number(p.precio_bs)).toBe(800);
  });

  it("estado: vencida desde el 01/02 a las 00:00, próxima a vencer con 3 días o menos", () => {
    const sql = `select string_agg(app.estado_mensualidad(false, '2026-01-31', d)::text, ',' order by d)
      from unnest(array['2026-01-27','2026-01-28','2026-01-31','2026-02-01']::date[]) d`;
    const salida = execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-tAc", sql], { encoding: "utf8" }).trim();
    expect(salida).toBe("activa,proxima_a_vencer,proxima_a_vencer,vencida");
  });

  it("ejemplo del documento: 01/01–31/01 + 4 días = 04/02, y queda registrado", async () => {
    const { data, error } = await admin.rpc("reponer_dias", { p_periodo: periodo, p_dias: 4, p_motivo: "Viaje del entrenador" });
    expect(error).toBeNull();
    expect(data).toBe("2026-02-04");
    const { data: mov } = await admin
      .from("movimientos_mensualidad")
      .select("tipo, dias, vencimiento_antes, vencimiento_despues, motivo")
      .eq("periodo_id", periodo)
      .eq("tipo", "reposicion")
      .single();
    expect(mov).toEqual({ tipo: "reposicion", dias: 4, vencimiento_antes: "2026-01-31", vencimiento_despues: "2026-02-04", motivo: "Viaje del entrenador" });
  });

  it("reposición y corrección exigen motivo", async () => {
    expect((await admin.rpc("reponer_dias", { p_periodo: periodo, p_dias: 2, p_motivo: " " })).error).not.toBeNull();
    expect((await admin.rpc("corregir_periodo", { p_periodo: periodo, p_inicio: "2026-01-02", p_vencimiento: "2026-02-04", p_motivo: "" })).error).not.toBeNull();
  });

  it("corregir no borra nada: lo anterior queda en el historial", async () => {
    const { error } = await admin.rpc("corregir_periodo", { p_periodo: periodo, p_inicio: "2026-01-02", p_vencimiento: "2026-02-05", p_motivo: "Empezó un día después" });
    expect(error).toBeNull();
    const { data: movs } = await admin.from("movimientos_mensualidad").select("tipo").eq("periodo_id", periodo).order("id");
    expect(movs!.map((m) => m.tipo)).toEqual(["alta", "reposicion", "correccion"]);
  });

  it("el admin no puede editar fechas directamente, ni borrar períodos", async () => {
    const upd = await admin.from("periodos_mensualidad").update({ fecha_vencimiento: "2027-12-31" }).eq("id", periodo).select();
    expect(upd.data ?? []).toEqual([]);
    const del = await admin.from("periodos_mensualidad").delete().eq("id", periodo).select();
    expect(del.data ?? []).toEqual([]);
    const { data } = await admin.from("periodos_mensualidad").select("fecha_vencimiento").eq("id", periodo).single();
    expect(data!.fecha_vencimiento).toBe("2026-02-05");
  });

  it("renovación con fechas que se cruzan es rechazada; una válida crea el período", async () => {
    const malo = await admin.rpc("renovar_mensualidad", { p_alumno: id, p_inicio: "2026-02-05", p_vencimiento: "2026-03-05", p_precio: 800 });
    expect(malo.error?.message).toMatch(/se cruzan/);
    const bueno = await admin.rpc("renovar_mensualidad", { p_alumno: id, p_inicio: "2026-02-06", p_vencimiento: "2026-03-05", p_precio: 850 });
    expect(bueno.error).toBeNull();
    const { data: p } = await admin.from("periodos_mensualidad").select("tipo, precio_bs").eq("id", bueno.data).single();
    expect(p).toEqual({ tipo: "renovacion", precio_bs: 850 });
  });

  it("sin 2FA el admin no puede reponer, corregir, renovar ni cobrar", async () => {
    expect((await adminSin2fa.rpc("reponer_dias", { p_periodo: periodo, p_dias: 1, p_motivo: "x" })).error).not.toBeNull();
    expect((await adminSin2fa.rpc("renovar_mensualidad", { p_alumno: id, p_inicio: "2027-01-01", p_vencimiento: "2027-01-31", p_precio: 1 })).error).not.toBeNull();
    const pago = await adminSin2fa.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 800, metodo: "qr" });
    expect(pago.error).not.toBeNull();
  });

  it("pago: importe distinto al del período rechazado; el completo se acepta una sola vez", async () => {
    const parcial = await admin.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 400, metodo: "efectivo" });
    expect(parcial.error?.message).toMatch(/precio completo/);
    const ok = await admin.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 800, metodo: "qr", fecha_pago: "2026-01-02" }).select("id").single();
    expect(ok.error).toBeNull();
    const doble = await admin.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 800, metodo: "qr" });
    expect(doble.error).not.toBeNull();
    // Anular con motivo libera el período para registrar el pago correcto.
    expect((await admin.rpc("anular_pago", { p_pago: ok.data!.id, p_motivo: "Método equivocado" })).error).toBeNull();
    const otra = await admin.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 800, metodo: "transferencia", fecha_pago: "2026-01-02" });
    expect(otra.error).toBeNull();
  });

  it("la renovación sin pago aparece como pendiente", async () => {
    const { data } = await admin.from("v_pagos_pendientes").select("alumno_id, tipo").eq("alumno_id", id);
    expect(data).toEqual([{ alumno_id: id, tipo: "renovacion" }]);
  });

  it("el alumno no obtiene ninguna fila financiera por ninguna vía", async () => {
    for (const t of ["pagos", "v_pagos_pendientes", "movimientos_mensualidad", "periodos_mensualidad", "precios_alumno"]) {
      const { data } = await alumna.from(t).select("*");
      expect(data ?? [], t).toEqual([]);
    }
    const ins = await alumna.from("pagos").insert({ periodo_id: periodo, alumno_id: id, monto_bs: 800, metodo: "qr" });
    expect(ins.error).not.toBeNull();
    expect((await alumna.rpc("reponer_dias", { p_periodo: periodo, p_dias: 30, p_motivo: "yo" })).error).not.toBeNull();
  });

  it("horario: 61 minutos rechazado por la base, 14:40 aceptado, faltar un día rechazado", async () => {
    const dias = [1, 2, 3, 4, 5];
    const largo = await admin.rpc("guardar_horario", { p_alumno: id, p_plan: "LUN_VIE", p_vigente_desde: "2026-01-01", p_bloques: dias.map((d) => ({ dia: d, hora: "14:40", duracion: 61 })) });
    expect(largo.error).not.toBeNull();
    const incompleto = await admin.rpc("guardar_horario", { p_alumno: id, p_plan: "LUN_VIE", p_vigente_desde: "2026-01-01", p_bloques: [{ dia: 1, hora: "14:40" }] });
    expect(incompleto.error?.message).toMatch(/cada día/);
    const ok = await admin.rpc("guardar_horario", { p_alumno: id, p_plan: "LUN_VIE", p_vigente_desde: "2026-01-01", p_bloques: dias.map((d) => ({ dia: d, hora: "14:40", duracion: 60 })) });
    expect(ok.error).toBeNull();
    // Lunes 05/01/2026: 14:40 a 15:40
    const { data } = await admin.rpc("agenda", { p_desde: "2026-01-05", p_hasta: "2026-01-05" });
    const fila = (data as { alumno_id: string; hora_inicio: string; hora_fin: string }[]).find((x) => x.alumno_id === id);
    expect(fila).toMatchObject({ hora_inicio: "14:40:00", hora_fin: "15:40:00" });
  });

  it("cambio de plan con fecha efectiva: no cambia el precio y la agenda respeta la fecha", async () => {
    const { data: antes } = await admin.from("precios_alumno").select("id").eq("alumno_id", id);
    const r = await admin.rpc("guardar_horario", { p_alumno: id, p_plan: "LUN_MIE_VIE", p_vigente_desde: "2026-01-12", p_bloques: [1, 3, 5].map((d) => ({ dia: d, hora: "07:00" })) });
    expect(r.error).toBeNull();
    const { data: despues } = await admin.from("precios_alumno").select("id").eq("alumno_id", id);
    expect(despues!.length).toBe(antes!.length);
    // Martes 06/01 todavía con el plan anterior; martes 13/01 ya no entrena.
    const { data } = await admin.rpc("agenda", { p_desde: "2026-01-06", p_hasta: "2026-01-13" });
    const mias = (data as { alumno_id: string; fecha: string }[]).filter((x) => x.alumno_id === id).map((x) => x.fecha);
    expect(mias).toContain("2026-01-06");
    expect(mias).not.toContain("2026-01-13");
    expect(mias).toContain("2026-01-12");
  });

  it("el alumno ve solo su propio horario en la agenda", async () => {
    const hoy = new Date().toISOString().slice(0, 10);
    const semana = new Date(Date.now() + 6 * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await alumna.rpc("agenda", { p_desde: hoy, p_hasta: semana });
    expect(error).toBeNull();
    const nombres = new Set((data as { nombres: string }[]).map((x) => x.nombres));
    expect([...nombres]).toEqual(["Valeria"]);
  });
});
