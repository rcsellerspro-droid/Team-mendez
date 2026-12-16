/**
 * Pruebas de privacidad contra Supabase local con datos ficticios
 * (npm run db:reset). Atacan la API directamente, sin pasar por la interfaz.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_SB);

async function entrar(email: string, password: string) {
  const c = createClient(URL_SB, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

describe.skipIf(!local)("privacidad entre alumnos y del administrador", () => {
  let a: SupabaseClient;
  let b: SupabaseClient;
  let adminSin2fa: SupabaseClient;
  let admin: SupabaseClient;
  let idA = "";
  let idB = "";

  beforeAll(async () => {
    a = await entrar("alumna1@teammendez.test", "Alumno2026!x");
    b = await entrar("alumno2@teammendez.test", "Alumno2026!x");
    adminSin2fa = await entrar("entrenador@teammendez.test", "Desarrollo2026!");
    admin = await entrar("entrenador@teammendez.test", "Desarrollo2026!");
    const secreto = readFileSync(".local/admin-totp.txt", "utf8").trim();
    const { data: f } = await admin.auth.mfa.listFactors();
    const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secreto) }).generate();
    const { error } = await admin.auth.mfa.challengeAndVerify({ factorId: f!.totp[0].id, code });
    if (error) throw error;
    const { data: todos } = await admin.from("alumnos").select("id, email");
    idA = todos!.find((x) => x.email === "alumna1@teammendez.test")!.id;
    idB = todos!.find((x) => x.email === "alumno2@teammendez.test")!.id;
  });

  it("cada alumno ve solo su propia ficha", async () => {
    const { data } = await a.from("alumnos").select("id");
    expect(data!.map((x) => x.id)).toEqual([idA]);
  });

  it("un alumno no obtiene la ficha de otro pidiendo su id", async () => {
    const { data } = await a.from("alumnos").select("*").eq("id", idB);
    expect(data).toEqual([]);
  });

  it("un alumno no ve precios, períodos, invitaciones ni auditoría", async () => {
    for (const tabla of ["precios_alumno", "periodos_mensualidad", "invitaciones", "auditoria"]) {
      const { data } = await b.from(tabla).select("*");
      expect(data, tabla).toEqual([]);
    }
    const { data: vista } = await b.from("v_alumnos_admin").select("*");
    expect(vista!.every((x) => x.id === idB)).toBe(true);
  });

  it("un alumno no puede modificar su ficha directamente", async () => {
    const { data } = await a.from("alumnos").update({ nombres: "Hackeado", plan: "LUN_VIE" }).eq("id", idA).select();
    expect(data).toEqual([]);
    const { data: ficha } = await a.from("alumnos").select("nombres").single();
    expect(ficha!.nombres).toBe("Valeria");
  });

  it("un alumno no puede crear alumnos ni darse rol admin", async () => {
    const ins = await a.from("alumnos").insert({ nombres: "X", apellidos: "Y", fecha_nacimiento: "2000-01-01", sexo: "M", whatsapp: "70000000", email: "x@x.test", plan: "LUN_VIE" });
    expect(ins.error).not.toBeNull();
    const rol = await a.from("perfiles").update({ rol: "admin" }).neq("id", "00000000-0000-0000-0000-000000000000").select();
    expect(rol.data ?? []).toEqual([]);
  });

  it("el alumno solo cambia su propio WhatsApp", async () => {
    const { error } = await a.rpc("actualizar_mi_whatsapp", { p_whatsapp: "71111111" });
    expect(error).toBeNull();
    const { data } = await admin.from("alumnos").select("whatsapp").eq("id", idB).single();
    expect(data!.whatsapp).not.toBe("71111111");
  });

  it("el administrador sin 2FA verificado no lee nada", async () => {
    const { data } = await adminSin2fa.from("alumnos").select("id");
    expect(data).toEqual([]);
    const { data: precios } = await adminSin2fa.from("precios_alumno").select("id");
    expect(precios).toEqual([]);
  });

  it("el administrador con 2FA ve a todos y nadie puede borrar alumnos", async () => {
    const { data } = await admin.from("alumnos").select("id");
    expect(data!.length).toBeGreaterThanOrEqual(6);
    const { data: borrados } = await admin.from("alumnos").delete().eq("id", idA).select();
    expect(borrados).toEqual([]);
  });

  it("un visitante sin sesión no lee nada", async () => {
    const anon = createClient(URL_SB, ANON, { auth: { persistSession: false } });
    const { data } = await anon.from("alumnos").select("id");
    expect(data).toEqual([]);
  });

  it("los cambios quedan auditados", async () => {
    const { data } = await admin.from("auditoria").select("tabla, accion").eq("registro_id", idA).eq("accion", "UPDATE");
    expect(data!.length).toBeGreaterThan(0);
  });
});
