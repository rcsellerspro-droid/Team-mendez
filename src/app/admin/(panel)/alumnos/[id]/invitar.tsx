"use client";

import { useActionState } from "react";
import { TarjetaInvitacion } from "@/components/invitacion";
import { Aviso, Boton } from "@/components/ui";
import { nuevaInvitacion, type ResultadoInvitacion } from "./acciones";

export function GenerarInvitacion({ alumnoId, nombre, whatsapp }: { alumnoId: string; nombre: string; whatsapp: string }) {
  const [estado, accion, pendiente] = useActionState<ResultadoInvitacion, FormData>(nuevaInvitacion, {});
  if (estado.enlace) {
    return <TarjetaInvitacion nombre={nombre} whatsapp={whatsapp} enlace={estado.enlace} expira={estado.expira!} />;
  }
  return (
    <form action={accion} className="flex flex-col gap-2">
      <input type="hidden" name="alumnoId" value={alumnoId} />
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <Boton type="submit" variante="secundario" disabled={pendiente}>
        {pendiente ? "Generando…" : "Generar nueva invitación"}
      </Boton>
    </form>
  );
}
