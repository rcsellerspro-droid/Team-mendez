"use client";

import { useState } from "react";
import { enlaceWhatsApp } from "@/lib/etiquetas";

export function TarjetaInvitacion({
  nombre,
  whatsapp,
  enlace,
  expira,
}: {
  nombre: string;
  whatsapp: string;
  enlace: string;
  expira: string;
}) {
  const [copiado, setCopiado] = useState(false);
  const texto = `Hola ${nombre}, este es tu enlace privado para activar tu cuenta en TEAM MENDEZ: ${enlace}`;
  const vence = new Date(expira).toLocaleString("es-BO", {
    timeZone: "America/La_Paz",
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-verde/40 bg-verde/5 p-4">
      <p className="text-sm font-semibold text-verde">Invitación lista</p>
      <p className="text-xs text-white/60">
        De un solo uso. Vence el {vence}. Solo se muestra ahora: si la pierdes, genera otra.
      </p>
      <code className="break-all rounded-lg bg-black/40 p-2 text-xs text-white/80">{enlace}</code>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="rounded-xl border border-white/20 px-3 py-2.5 text-sm"
          onClick={async () => {
            await navigator.clipboard.writeText(enlace);
            setCopiado(true);
          }}
        >
          {copiado ? "Copiado" : "Copiar enlace"}
        </button>
        <a
          href={enlaceWhatsApp(whatsapp, texto)}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-verde px-3 py-2.5 text-center text-sm font-semibold text-negro"
        >
          Enviar por WhatsApp
        </a>
      </div>
    </div>
  );
}
