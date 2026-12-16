"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/ui";
import { cambiarContrasena, cambiarWhatsapp, type Estado } from "./acciones";

export function FormWhatsapp({ actual }: { actual: string }) {
  const [e, accion, pendiente] = useActionState<Estado, FormData>(cambiarWhatsapp, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <Campo etiqueta="WhatsApp" name="whatsapp" type="tel" defaultValue={actual} required />
      {e.error ? <Aviso>{e.error}</Aviso> : e.ok ? <Aviso tipo="ok">{e.ok}</Aviso> : null}
      <Boton type="submit" variante="secundario" disabled={pendiente}>Guardar WhatsApp</Boton>
    </form>
  );
}

export function FormContrasena() {
  const [e, accion, pendiente] = useActionState<Estado, FormData>(cambiarContrasena, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <Campo etiqueta="Nueva contraseña" name="contrasena" type="password" autoComplete="new-password" required />
      <Campo etiqueta="Repite la contraseña" name="repetir" type="password" autoComplete="new-password" required />
      {e.error ? <Aviso>{e.error}</Aviso> : e.ok ? <Aviso tipo="ok">{e.ok}</Aviso> : null}
      <Boton type="submit" variante="secundario" disabled={pendiente}>Cambiar contraseña</Boton>
    </form>
  );
}
