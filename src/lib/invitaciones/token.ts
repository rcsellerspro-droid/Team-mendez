import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const HORAS_VIGENCIA_INVITACION = 72;

/** Token aleatorio de 256 bits; en la base solo se guarda su hash. */
export function generarToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
