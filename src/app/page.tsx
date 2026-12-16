import Link from "next/link";
import { Marca } from "@/components/ui";

// La página comercial pública llega en la fase 4 (necesita la foto y el video reales).
export default function Inicio() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <Marca className="text-4xl" />
      <p className="max-w-md text-white/70">
        Entrenamiento personalizado. Seguimiento profesional. Resultados con planificación.
      </p>
      <Link href="/ingresar" className="rounded-xl bg-verde px-6 py-3 text-sm font-semibold text-negro">
        Ingresar
      </Link>
    </main>
  );
}
