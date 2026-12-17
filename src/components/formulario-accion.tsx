"use client";

import { useActionState, type ReactNode } from "react";
import type { Resultado } from "@/lib/acciones";
import { Aviso, Boton } from "./ui";

/** Formulario con una acción de servidor que devuelve { error } u { ok }. */
export function FormularioAccion({
  accion,
  textoBoton,
  variante = "primario",
  children,
}: {
  accion: (previo: Resultado, datos: FormData) => Promise<Resultado>;
  textoBoton: string;
  variante?: "primario" | "secundario";
  children?: ReactNode;
}) {
  const [estado, enviar, pendiente] = useActionState<Resultado, FormData>(accion, {});
  return (
    <form action={enviar} className="flex flex-col gap-3">
      {children}
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      {estado.ok ? <Aviso tipo="ok">{estado.ok}</Aviso> : null}
      <Boton type="submit" variante={variante} disabled={pendiente}>
        {pendiente ? "Guardando…" : textoBoton}
      </Boton>
    </form>
  );
}

/** Bloque desplegable para no saturar la ficha en el celular. */
export function Desplegable({ titulo, children, abierto = false }: { titulo: string; children: ReactNode; abierto?: boolean }) {
  return (
    <details open={abierto} className="group rounded-xl border border-white/10 px-3 py-2 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-sm font-medium">
        {titulo}
        <span className="text-verde transition group-open:rotate-45">+</span>
      </summary>
      <div className="pt-3 pb-1">{children}</div>
    </details>
  );
}
