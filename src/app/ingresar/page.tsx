import type { Metadata } from "next";
import { Marca } from "@/components/ui";
import { FormularioIngreso } from "./formulario";

export const metadata: Metadata = { title: "Ingresar · TEAM MENDEZ" };

export default function PaginaIngreso() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 p-6">
      <div className="text-center">
        <Marca className="text-3xl" />
        <p className="mt-2 text-sm text-white/60">Accede a tu espacio de entrenamiento</p>
      </div>
      <FormularioIngreso />
      <p className="text-center text-xs text-white/40">
        El acceso es solo por invitación de tu entrenador.
      </p>
    </main>
  );
}
