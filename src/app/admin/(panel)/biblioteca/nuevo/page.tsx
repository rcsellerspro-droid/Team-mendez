import Link from "next/link";
import { exigirAdmin } from "@/lib/auth";
import { leerCatalogos } from "@/lib/biblioteca/catalogos";
import { FormularioEjercicio } from "../formulario";

export default async function NuevoEjercicio() {
  const { supabase } = await exigirAdmin();
  const catalogos = await leerCatalogos(supabase);
  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/biblioteca" className="text-sm text-white/60">← Biblioteca</Link>
      <h1 className="text-xl font-semibold">Nuevo ejercicio</h1>
      <p className="text-sm text-white/60">Las fotos se agregan después de crearlo.</p>
      <FormularioEjercicio
        catalogos={catalogos}
        e={{ id: "", nombre: "", categoria_id: null, musculo_principal_id: null, equipamiento_id: null, fase_excentrica: "", fase_concentrica: "", instrucciones: "", errores_frecuentes: "", respiracion: "", indicaciones: "", ficha_revisada: false, secundarios: [] }}
      />
    </div>
  );
}
