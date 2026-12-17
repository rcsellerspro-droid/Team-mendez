import { redirect } from "next/navigation";
import { Marca } from "@/components/ui";
import { obtenerSesion } from "@/lib/auth";
import { AltaNueva, VerificarExistente } from "./formularios";

export default async function PaginaSegundoFactor() {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/ingresar");
  if (sesion.rol !== "admin") redirect("/portal");
  if (sesion.nivelActual === "aal2") redirect("/admin");

  const { data } = await sesion.supabase.auth.mfa.listFactors();
  const verificado = data?.totp.find((f) => f.status === "verified");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <Marca className="text-2xl" />
        <h1 className="mt-3 text-lg font-semibold">Verificación en dos pasos</h1>
      </div>
      {verificado ? <VerificarExistente factorId={verificado.id} /> : <AltaNueva />}
    </main>
  );
}
