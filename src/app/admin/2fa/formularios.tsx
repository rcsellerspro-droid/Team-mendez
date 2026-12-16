"use client";

import { useActionState, useState, useTransition } from "react";
import { Aviso, Boton, Campo } from "@/components/ui";
import { iniciarAlta, verificarCodigo, type Alta, type Verificacion } from "./acciones";

function FormularioCodigo({ factorId }: { factorId: string }) {
  const [estado, accion, pendiente] = useActionState<Verificacion, FormData>(verificarCodigo, {});
  return (
    <form action={accion} className="flex flex-col gap-4">
      <input type="hidden" name="factorId" value={factorId} />
      <Campo
        etiqueta="Código de 6 dígitos"
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
      />
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <Boton type="submit" disabled={pendiente}>
        {pendiente ? "Verificando…" : "Verificar"}
      </Boton>
    </form>
  );
}

export function VerificarExistente({ factorId }: { factorId: string }) {
  return <FormularioCodigo factorId={factorId} />;
}

export function AltaNueva() {
  const [alta, setAlta] = useState<Alta | null>(null);
  const [pendiente, iniciar] = useTransition();

  if (!alta?.factorId) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-white/70">
          El panel exige un segundo factor. Necesitas una app autenticadora en tu
          celular (Google Authenticator, Microsoft Authenticator o similar).
        </p>
        {alta?.error ? <Aviso>{alta.error}</Aviso> : null}
        <Boton disabled={pendiente} onClick={() => iniciar(async () => setAlta(await iniciarAlta()))}>
          {pendiente ? "Preparando…" : "Configurar verificación en dos pasos"}
        </Boton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-white/70">Escanea este código con tu app autenticadora:</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={alta.qr} alt="Código QR para la app autenticadora" className="mx-auto rounded-xl bg-white p-2" />
      <p className="break-all text-center font-mono text-xs text-white/50">
        Clave manual: {alta.secreto}
      </p>
      <FormularioCodigo factorId={alta.factorId} />
    </div>
  );
}
