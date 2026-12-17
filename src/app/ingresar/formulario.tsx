"use client";

import { useActionState } from "react";
import { Aviso, Boton, Campo } from "@/components/ui";
import { ingresar, type EstadoFormulario } from "./acciones";

export function FormularioIngreso() {
  const [estado, accion, pendiente] = useActionState<EstadoFormulario, FormData>(ingresar, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <Campo etiqueta="Correo electrónico" name="email" type="email" autoComplete="email" required />
      <Campo etiqueta="Contraseña" name="contrasena" type="password" autoComplete="current-password" required />
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <Boton type="submit" disabled={pendiente}>
        {pendiente ? "Ingresando…" : "Ingresar"}
      </Boton>
    </form>
  );
}
