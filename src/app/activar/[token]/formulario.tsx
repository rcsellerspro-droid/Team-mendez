"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/ui";
import { activarCuenta, type EstadoActivacion } from "./acciones";

export function FormularioActivacion({ token }: { token: string }) {
  const [estado, accion, pendiente] = useActionState<EstadoActivacion, FormData>(activarCuenta, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <Campo etiqueta="Crea tu contraseña" name="contrasena" type="password" autoComplete="new-password" required ayuda="Mínimo 10 caracteres, con letras y números." />
      <Campo etiqueta="Repite la contraseña" name="repetir" type="password" autoComplete="new-password" required />
      <label className="flex items-start gap-3 text-sm text-white/80">
        <input type="checkbox" name="acepto" value="si" required className="mt-1 h-4 w-4 accent-[#A6FF00]" />
        <span>
          Leí y acepto la{" "}
          <Link href="/privacidad" target="_blank" className="text-verde underline">política de privacidad</Link>{" "}
          y el uso de mis datos para personalizar mi entrenamiento.
        </span>
      </label>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <Boton type="submit" disabled={pendiente}>{pendiente ? "Activando…" : "Activar mi cuenta"}</Boton>
    </form>
  );
}
