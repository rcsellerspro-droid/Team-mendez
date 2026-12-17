import type { Metadata } from "next";
import { Aviso, Marca } from "@/components/ui";
import { buscarInvitacionValida } from "@/lib/invitaciones/validar";
import { FormularioActivacion } from "./formulario";

export const metadata: Metadata = { title: "Activar cuenta · TEAM MENDEZ", referrer: "no-referrer" };

export default async function Activar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await buscarInvitacionValida(token);
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-6">
      <div className="text-center"><Marca className="text-3xl" /></div>
      {inv ? (
        <>
          <div>
            <h1 className="text-xl font-semibold">Hola, {inv.nombres}</h1>
            <p className="mt-1 text-sm text-white/60">
              Crea tu contraseña para entrar a tu espacio de entrenamiento. Tu usuario será {inv.email}.
            </p>
          </div>
          <FormularioActivacion token={token} />
        </>
      ) : (
        <Aviso>Esta invitación no es válida, ya se usó o venció. Pide una nueva a tu entrenador.</Aviso>
      )}
    </main>
  );
}
