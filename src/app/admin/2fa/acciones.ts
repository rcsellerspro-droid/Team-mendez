"use server";

import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { obtenerSesion } from "@/lib/auth";

async function sesionAdmin() {
  const sesion = await obtenerSesion();
  if (!sesion || sesion.rol !== "admin") redirect("/ingresar");
  return sesion;
}

export type Alta = { factorId?: string; qr?: string; secreto?: string; error?: string };

export async function iniciarAlta(): Promise<Alta> {
  const { supabase } = await sesionAdmin();
  const { data: lista } = await supabase.auth.mfa.listFactors();
  // Limpia altas a medias que nunca se verificaron.
  for (const f of lista?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `TEAM MENDEZ ${Date.now()}`,
    issuer: "TEAM MENDEZ",
  });
  if (error || !data) return { error: "No se pudo iniciar la verificación en dos pasos." };
  const qr = await QRCode.toDataURL(data.totp.uri, { margin: 1, width: 220 });
  return { factorId: data.id, qr, secreto: data.totp.secret };
}

export type Verificacion = { error?: string };

export async function verificarCodigo(
  _previo: Verificacion,
  datos: FormData,
): Promise<Verificacion> {
  const { supabase } = await sesionAdmin();
  const factorId = String(datos.get("factorId") ?? "");
  const codigo = String(datos.get("codigo") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(codigo)) return { error: "El código tiene 6 dígitos." };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: codigo });
  if (error) return { error: "Código incorrecto o vencido. Prueba con el siguiente." };
  redirect("/admin");
}
