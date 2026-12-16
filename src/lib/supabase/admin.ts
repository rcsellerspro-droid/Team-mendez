import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

/**
 * Cliente con clave de servicio: salta RLS. Uso restringido a operaciones
 * que no pueden hacerse con la sesión del usuario (activar invitaciones,
 * crear cuentas). Nunca se importa en código de cliente.
 */
export function crearClienteServicio() {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return createClient(SUPABASE_URL, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
