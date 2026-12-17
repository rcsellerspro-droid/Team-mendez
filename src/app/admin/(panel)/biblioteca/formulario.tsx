import { FormularioAccion } from "@/components/formulario-accion";
import { Campo, Selector } from "@/components/ui";
import type { Catalogos } from "@/lib/biblioteca/catalogos";
import { guardarEjercicio } from "./acciones";

export type DatosEjercicio = {
  id: string; nombre: string; categoria_id: number | null; musculo_principal_id: number | null; equipamiento_id: number | null;
  fase_excentrica: string; fase_concentrica: string; instrucciones: string; errores_frecuentes: string;
  respiracion: string; indicaciones: string; ficha_revisada: boolean; secundarios: number[];
};

function Area({ etiqueta, name, defaultValue, filas = 3 }: { etiqueta: string; name: string; defaultValue: string; filas?: number }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-white/70">{etiqueta}</span>
      <textarea name={name} defaultValue={defaultValue} rows={filas} className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-base outline-none focus:border-verde" />
    </label>
  );
}

export function FormularioEjercicio({ e, catalogos }: { e: DatosEjercicio; catalogos: Catalogos }) {
  return (
    <FormularioAccion accion={guardarEjercicio} textoBoton={e.id ? "Guardar cambios" : "Crear ejercicio"}>
      <input type="hidden" name="id" value={e.id} />
      <Campo etiqueta="Nombre" name="nombre" defaultValue={e.nombre} required />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Selector etiqueta="Categoría" name="categoria_id" defaultValue={e.categoria_id ?? ""} required>
          <option value="" disabled>Elegir</option>
          {catalogos.categorias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </Selector>
        <Selector etiqueta="Músculo principal" name="musculo_principal_id" defaultValue={e.musculo_principal_id ?? ""} required>
          <option value="" disabled>Elegir</option>
          {catalogos.grupos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </Selector>
        <Selector etiqueta="Equipamiento" name="equipamiento_id" defaultValue={e.equipamiento_id ?? ""} required>
          <option value="" disabled>Elegir</option>
          {catalogos.equipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
        </Selector>
      </div>
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1.5 text-white/70">Músculos secundarios</legend>
        <div className="flex flex-wrap gap-2">
          {catalogos.grupos.map((g) => (
            <label key={g.id} className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 has-[:checked]:border-verde has-[:checked]:text-verde">
              <input type="checkbox" name="secundarios" value={g.id} defaultChecked={e.secundarios.includes(g.id)} className="sr-only" />
              {g.nombre}
            </label>
          ))}
        </div>
      </fieldset>
      <Area etiqueta="Instrucciones de ejecución" name="instrucciones" defaultValue={e.instrucciones} filas={4} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Area etiqueta="Fase excéntrica" name="fase_excentrica" defaultValue={e.fase_excentrica} filas={2} />
        <Area etiqueta="Fase concéntrica" name="fase_concentrica" defaultValue={e.fase_concentrica} filas={2} />
      </div>
      <Area etiqueta="Errores frecuentes" name="errores_frecuentes" defaultValue={e.errores_frecuentes} />
      <Area etiqueta="Respiración recomendada" name="respiracion" defaultValue={e.respiracion} filas={2} />
      <Area etiqueta="Indicaciones técnicas importantes" name="indicaciones" defaultValue={e.indicaciones} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="ficha_revisada" value="si" defaultChecked={e.ficha_revisada} className="accent-verde" />
        Ficha revisada por el entrenador
      </label>
    </FormularioAccion>
  );
}
