import { createClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";
import { readFileSync } from "node:fs";

export const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_SB);

export async function entrar(email: string, password: string) {
  const c = createClient(URL_SB, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

/** Admin con 2FA verificado. Un código TOTP no se acepta dos veces, así que
 *  si otra prueba ya lo usó, espera al siguiente código. */
export async function entrarAdminVerificado() {
  const admin = await entrar("entrenador@teammendez.test", "Desarrollo2026!");
  const secreto = readFileSync(".local/admin-totp.txt", "utf8").trim();
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secreto) });
  const { data: f } = await admin.auth.mfa.listFactors();
  for (let intento = 0; intento < 3; intento++) {
    const { error } = await admin.auth.mfa.challengeAndVerify({ factorId: f!.totp[0].id, code: totp.generate() });
    if (!error) return admin;
    const restante = 30_000 - (Date.now() % 30_000);
    await new Promise((r) => setTimeout(r, restante + 500));
  }
  throw new Error("No se pudo verificar el 2FA del admin de prueba");
}
