import type { Metadata } from "next";
import { Marca } from "@/components/ui";
import { crearClienteServidor } from "@/lib/supabase/server";
import { formatearFecha } from "@/lib/fechas";

export const metadata: Metadata = { title: "Política de privacidad · TEAM MENDEZ" };

export default async function Privacidad() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("versiones_consentimiento")
    .select("version, contenido, publicada_en")
    .order("publicada_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-6">
      <Marca className="text-xl" />
      <h1 className="mt-4 text-2xl font-semibold">Política de privacidad</h1>
      {data ? (
        <>
          <p className="mt-1 text-xs text-white/50">
            Versión {data.version} · {formatearFecha(new Date(data.publicada_en))}
          </p>
          <div className="mt-6 whitespace-pre-line text-sm leading-relaxed text-white/80">{data.contenido}</div>
        </>
      ) : (
        <p className="mt-4 text-sm text-white/60">Política no publicada.</p>
      )}
    </main>
  );
}
