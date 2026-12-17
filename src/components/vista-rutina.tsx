import { etiquetas, PARAMETROS, SECCIONES, TIPOS_GRUPO, type Contenido, type Item } from "@/lib/rutinas/modelo";

export type FichaBreve = {
  instrucciones: string; errores_frecuentes: string; respiracion: string; indicaciones: string;
  fase_excentrica: string; fase_concentrica: string; fotos: string[];
};

function Parametros({ it }: { it: Item }) {
  const valores = PARAMETROS.filter((p) => it[p.clave]);
  if (!valores.length) return null;
  return (
    <dl className="mt-1.5 flex flex-wrap gap-1.5">
      {valores.map((p) => (
        <div key={p.clave} className="rounded-lg bg-white/[0.06] px-2 py-1 text-xs">
          <dt className="inline text-white/50">{p.titulo} </dt>
          <dd className="inline font-semibold">{it[p.clave]}</dd>
        </div>
      ))}
    </dl>
  );
}

function Ficha({ f }: { f: FichaBreve }) {
  const filas: [string, string][] = [
    ["Ejecución", f.instrucciones], ["Fase excéntrica", f.fase_excentrica], ["Fase concéntrica", f.fase_concentrica],
    ["Errores frecuentes", f.errores_frecuentes], ["Respiración", f.respiracion], ["Indicaciones", f.indicaciones],
  ];
  const con = filas.filter(([, v]) => v);
  if (!con.length && !f.fotos.length) return null;
  return (
    <details className="mt-2 text-xs text-white/70">
      <summary className="cursor-pointer text-verde">Ver cómo se hace</summary>
      <div className="mt-2 flex flex-col gap-2">
        {f.fotos.length ? (
          <div className="grid grid-cols-2 gap-2">
            {f.fotos.map((u) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={u} src={u} alt="" className="w-full rounded-lg bg-white/5 object-contain" />
            ))}
          </div>
        ) : null}
        {con.map(([t, v]) => (
          <p key={t}><span className="font-semibold text-white/90">{t}: </span>{v}</p>
        ))}
      </div>
    </details>
  );
}

/** Rutina en modo lectura (admin al ver versiones y alumno en su portal). */
export function VistaRutina({ contenido, fichas }: { contenido: Contenido; fichas?: Record<string, FichaBreve> }) {
  if (!contenido.dias.length) return <p className="text-sm text-white/50">Esta rutina no tiene días.</p>;
  return (
    <div className="flex flex-col gap-4">
      {contenido.dias.map((d) => (
        <section key={d.id} className="rounded-2xl border border-white/10 p-4">
          <h2 className="mb-3 text-lg font-semibold text-verde">{d.titulo}</h2>
          <div className="flex flex-col gap-4">
            {SECCIONES.filter((s) => d.secciones[s.clave].length).map((s) => {
              const grupos = d.secciones[s.clave];
              const et = etiquetas(grupos);
              return (
                <div key={s.clave}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">{s.titulo}</h3>
                  <ol className="flex flex-col gap-2">
                    {grupos.map((g, gi) => (
                      <li key={g.id} className={g.tipo === "simple" ? "" : "rounded-xl border border-verde/30 p-2"}>
                        {g.tipo !== "simple" ? (
                          <p className="mb-1.5 px-1 text-xs font-semibold text-verde">
                            {TIPOS_GRUPO[g.tipo]}{g.rondas ? ` · ${g.rondas} rondas` : ""}{g.descanso ? ` · descanso ${g.descanso}` : ""}
                          </p>
                        ) : null}
                        <ol className="flex flex-col gap-2">
                          {g.items.map((it, ii) => (
                            <li key={it.id} className="rounded-xl bg-white/[0.03] p-3">
                              <p className="text-sm font-medium">
                                <span className="mr-2 text-verde">{et[gi][ii]}</span>{it.nombre}
                              </p>
                              <Parametros it={it} />
                              {it.indicaciones ? <p className="mt-1.5 text-xs text-white/70">{it.indicaciones}</p> : null}
                              {fichas?.[it.ejercicio_id] ? <Ficha f={fichas[it.ejercicio_id]} /> : null}
                            </li>
                          ))}
                        </ol>
                      </li>
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
