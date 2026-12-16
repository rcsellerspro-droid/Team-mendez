import Link from "next/link";
import { Tarjeta } from "@/components/ui";
import { exigirAlumno } from "@/lib/auth";

export default async function InicioPortal() {
  const { supabase, user } = await exigirAlumno();
  const { data: alumno } = await supabase
    .from("alumnos")
    .select("nombres")
    .eq("usuario_id", user.id)
    .single();

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold leading-snug">
        ¡Hola, {alumno?.nombres}! <span className="block text-base font-normal text-white/70">Bienvenido a tu espacio de entrenamiento.</span>
      </h1>
      {/* La fotografía real del entrenador se agregará cuando la envíe. No se usan fotos de stock. */}
      <div className="flex aspect-[4/5] w-full items-center justify-center rounded-2xl border border-dashed border-white/15 text-center text-sm text-white/40">
        Fotografía del entrenador
        <br />
        (pendiente de recibir)
      </div>
      <Tarjeta>
        <h2 className="mb-3 font-semibold">Accesos rápidos</h2>
        <Link href="/portal/perfil" className="block rounded-xl border border-white/15 px-4 py-3 text-sm hover:border-verde">
          Mi perfil
        </Link>
      </Tarjeta>
    </div>
  );
}
