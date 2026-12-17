"use client";

import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { Aviso, Boton } from "@/components/ui";
import type { Resultado } from "@/lib/acciones";
import {
  ORGANIZACIONES, PARAMETROS, SECCIONES, TIPOS_GRUPO, duplicarGrupo, etiquetas, nuevoDia, nuevoId, nuevoItem,
  separar, sugerenciasTitulo, tituloSiguiente, unirConSiguiente,
  type ClaveSeccion, type Contenido, type Grupo, type Item, type Organizacion,
} from "@/lib/rutinas/modelo";
import { guardarBorrador, publicar } from "../acciones";

export type EjercicioBiblioteca = { id: string; nombre: string; grupo: string; equipo: string; busqueda: string; favorito: boolean };

type Destino = { seccion: ClaveSeccion; grupo: number | null; tipo?: Grupo["tipo"] };

const normal = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// ---------------------------------------------------------------------------
// Selector de ejercicios
// ---------------------------------------------------------------------------
function Selector({ ejercicios, alElegir, alCerrar }: { ejercicios: EjercicioBiblioteca[]; alElegir: (e: EjercicioBiblioteca) => void; alCerrar: () => void }) {
  const [q, setQ] = useState("");
  const [soloFav, setSoloFav] = useState(false);
  const [grupo, setGrupo] = useState("");
  const grupos = useMemo(() => [...new Set(ejercicios.map((e) => e.grupo))].sort(), [ejercicios]);
  const lista = useMemo(() => {
    const t = normal(q.trim());
    return ejercicios
      .filter((e) => (!t || e.busqueda.includes(t)) && (!soloFav || e.favorito) && (!grupo || e.grupo === grupo))
      .sort((a, b) => Number(b.favorito) - Number(a.favorito) || a.nombre.localeCompare(b.nombre, "es"))
      .slice(0, 80);
  }, [ejercicios, q, soloFav, grupo]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-negro/95 backdrop-blur" role="dialog" aria-label="Elegir ejercicio">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 overflow-hidden p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Añadir ejercicio</h2>
          <button onClick={alCerrar} className="text-sm text-white/60">Cerrar</button>
        </div>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar (ej. “press”, “sentad”)" className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-base outline-none focus:border-verde" />
        <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
          <button onClick={() => setSoloFav(!soloFav)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 ${soloFav ? "border-verde text-verde" : "border-white/15"}`}>★ Favoritos</button>
          {grupos.map((g) => (
            <button key={g} onClick={() => setGrupo(grupo === g ? "" : g)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 ${grupo === g ? "border-verde text-verde" : "border-white/15"}`}>{g}</button>
          ))}
        </div>
        <ul className="flex-1 divide-y divide-white/10 overflow-y-auto rounded-xl border border-white/10">
          {lista.map((e) => (
            <li key={e.id}>
              <button onClick={() => alElegir(e)} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-white/5">
                <span className="text-sm">{e.favorito ? <span className="text-verde">★ </span> : null}{e.nombre}</span>
                <span className="whitespace-nowrap text-xs text-white/40">{e.grupo} · {e.equipo}</span>
              </button>
            </li>
          ))}
          {lista.length === 0 ? <li className="p-4 text-sm text-white/50">Sin resultados.</li> : null}
        </ul>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Ejercicio con sus parámetros
// ---------------------------------------------------------------------------
function TarjetaItem({
  it, etiqueta, cambiar, duplicar, quitar, subir, bajar,
}: {
  it: Item; etiqueta: string; cambiar: (c: Partial<Item>) => void; duplicar: () => void; quitar: () => void; subir?: () => void; bajar?: () => void;
}) {
  return (
    <div className="rounded-xl bg-white/[0.04] p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-sm font-medium"><span className="mr-2 text-verde">{etiqueta}</span>{it.nombre}</p>
        <div className="flex shrink-0 gap-1 text-xs">
          {subir ? <button onClick={subir} className="rounded-md px-1.5 py-1 text-white/60 hover:bg-white/10" aria-label="Subir">↑</button> : null}
          {bajar ? <button onClick={bajar} className="rounded-md px-1.5 py-1 text-white/60 hover:bg-white/10" aria-label="Bajar">↓</button> : null}
          <button onClick={duplicar} className="rounded-md px-1.5 py-1 text-white/60 hover:bg-white/10">Duplicar</button>
          <button onClick={quitar} className="rounded-md px-1.5 py-1 text-red-300 hover:bg-white/10">Quitar</button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {PARAMETROS.map((p) => (
          <label key={p.clave} className="flex flex-col gap-0.5 text-[11px] text-white/50">
            {p.titulo}
            <input
              list={`sug-${p.clave}`}
              value={it[p.clave]}
              onChange={(e) => cambiar({ [p.clave]: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-negro px-2 py-1.5 text-sm text-blanco outline-none focus:border-verde"
            />
          </label>
        ))}
      </div>
      <textarea
        value={it.indicaciones}
        onChange={(e) => cambiar({ indicaciones: e.target.value })}
        placeholder="Indicaciones y observaciones"
        rows={1}
        className="mt-2 w-full rounded-lg border border-white/10 bg-negro px-2 py-1.5 text-sm outline-none focus:border-verde"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grupo arrastrable (ejercicio suelto, superserie o circuito)
// ---------------------------------------------------------------------------
function GrupoArrastrable({ id, children }: { id: string; children: (asa: ReactNode) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const asa = (
    <button {...attributes} {...listeners} className="cursor-grab touch-none rounded-md px-1.5 py-1 text-white/40 hover:bg-white/10" aria-label="Arrastrar para reordenar">⠿</button>
  );
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}>
      {children(asa)}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------
export function EditorRutina({
  rutinaId, inicial, ejercicios, esPlantilla, estado, cambiosSinPublicar,
}: {
  rutinaId: string;
  inicial: { nombre: string; organizacion: Organizacion; contenido: Contenido };
  ejercicios: EjercicioBiblioteca[];
  esPlantilla: boolean;
  estado: "borrador" | "publicada" | "archivada";
  cambiosSinPublicar: boolean;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(inicial.nombre);
  const [org, setOrg] = useState<Organizacion>(inicial.organizacion);
  const [c, setC] = useState<Contenido>(inicial.contenido);
  const [diaActivo, setDiaActivo] = useState(0);
  const [destino, setDestino] = useState<Destino | null>(null);
  const [sucio, setSucio] = useState(false);
  const [msg, setMsg] = useState<Resultado>({});
  const [pendiente, iniciar] = useTransition();
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sucio]);

  function editar(f: (copia: Contenido) => void) {
    setC((previo) => {
      const copia = structuredClone(previo);
      f(copia);
      return copia;
    });
    setSucio(true);
    setMsg({});
  }
  const dia = c.dias[diaActivo];

  function grupos(s: ClaveSeccion) {
    return dia.secciones[s];
  }
  function cambiarGrupos(s: ClaveSeccion, f: (g: Grupo[]) => Grupo[]) {
    editar((x) => {
      x.dias[diaActivo].secciones[s] = f(x.dias[diaActivo].secciones[s]);
    });
  }

  function anadirDia() {
    editar((x) => {
      x.dias.push(nuevoDia(tituloSiguiente(org, x.dias.map((d) => d.titulo))));
    });
    setDiaActivo(c.dias.length);
  }

  function elegido(e: EjercicioBiblioteca) {
    if (!destino) return;
    const item = nuevoItem(e);
    cambiarGrupos(destino.seccion, (gs) => {
      if (destino.grupo === null) return [...gs, { id: nuevoId(), tipo: destino.tipo ?? "simple", rondas: "", descanso: "", items: [item] }];
      return gs.map((g, i) => (i === destino.grupo ? { ...g, items: [...g.items, item] } : g));
    });
    setDestino(null);
  }

  function guardar(y?: () => Promise<Resultado>) {
    iniciar(async () => {
      const r = await guardarBorrador(rutinaId, { nombre, organizacion: org, contenido: c });
      if (r.error) return setMsg(r);
      setSucio(false);
      setMsg(y ? await y() : r);
      router.refresh();
    });
  }

  const textoPublicar = estado === "publicada" ? "Publicar cambios" : "Publicar para el alumno";
  const hayCambios = sucio || cambiosSinPublicar || estado === "borrador";

  return (
    <div className="flex flex-col gap-4">
      {PARAMETROS.map((p) => (
        <datalist key={p.clave} id={`sug-${p.clave}`}>
          {p.sugeridos.map((s) => <option key={s} value={s} />)}
        </datalist>
      ))}
      <datalist id="sug-titulos">{sugerenciasTitulo(org).map((s) => <option key={s} value={s} />)}</datalist>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
        <input value={nombre} onChange={(e) => { setNombre(e.target.value); setSucio(true); }} aria-label="Nombre de la rutina" className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-base font-semibold outline-none focus:border-verde" />
        <select value={org} onChange={(e) => { setOrg(e.target.value as Organizacion); setSucio(true); }} aria-label="Organización" className="rounded-xl border border-white/15 bg-[#111] px-3 py-3 text-sm outline-none focus:border-verde">
          {Object.entries(ORGANIZACIONES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Días o sesiones */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {c.dias.map((d, i) => (
          <button key={d.id} onClick={() => setDiaActivo(i)} className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm ${i === diaActivo ? "border-verde bg-verde text-negro font-semibold" : "border-white/15"}`}>
            {d.titulo || "Sin nombre"}
          </button>
        ))}
        <button onClick={anadirDia} className="whitespace-nowrap rounded-full border border-dashed border-white/30 px-4 py-2 text-sm text-white/70">+ {org === "dias" ? "Día" : "Sesión"}</button>
      </div>

      {!dia ? (
        <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">
          Empieza añadiendo un {org === "dias" ? "día" : "día o sesión"}.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <input list="sug-titulos" value={dia.titulo} onChange={(e) => editar((x) => { x.dias[diaActivo].titulo = e.target.value; })} aria-label="Nombre del día o sesión" className="flex-1 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-sm outline-none focus:border-verde" />
            <button disabled={diaActivo === 0} onClick={() => { editar((x) => { x.dias = arrayMove(x.dias, diaActivo, diaActivo - 1); }); setDiaActivo(diaActivo - 1); }} className="rounded-lg px-2 py-2 text-xs text-white/60 disabled:opacity-30">←</button>
            <button disabled={diaActivo === c.dias.length - 1} onClick={() => { editar((x) => { x.dias = arrayMove(x.dias, diaActivo, diaActivo + 1); }); setDiaActivo(diaActivo + 1); }} className="rounded-lg px-2 py-2 text-xs text-white/60 disabled:opacity-30">→</button>
            <button onClick={() => { editar((x) => { const copia = structuredClone(x.dias[diaActivo]); copia.id = nuevoId(); copia.titulo = tituloSiguiente(org, x.dias.map((d) => d.titulo)); for (const s of SECCIONES) copia.secciones[s.clave] = copia.secciones[s.clave].map(duplicarGrupo); x.dias.splice(diaActivo + 1, 0, copia); }); setDiaActivo(diaActivo + 1); }} className="rounded-lg border border-white/15 px-3 py-2 text-xs">Duplicar</button>
            <button onClick={() => { if (confirm(`¿Quitar “${dia.titulo}” del borrador?`)) { editar((x) => { x.dias.splice(diaActivo, 1); }); setDiaActivo(Math.max(0, diaActivo - 1)); } }} className="rounded-lg border border-red-400/30 px-3 py-2 text-xs text-red-300">Quitar</button>
          </div>

          {SECCIONES.map((s) => {
            const gs = grupos(s.clave);
            const et = etiquetas(gs);
            const alSoltar = (e: DragEndEvent) => {
              if (!e.over || e.active.id === e.over.id) return;
              const de = gs.findIndex((g) => g.id === e.active.id);
              const a = gs.findIndex((g) => g.id === e.over!.id);
              cambiarGrupos(s.clave, (lista) => arrayMove(lista, de, a));
            };
            return (
              <section key={s.clave} className="rounded-2xl border border-white/10 p-3">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">{s.titulo}</h3>
                <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={alSoltar}>
                  <SortableContext items={gs.map((g) => g.id)} strategy={verticalListSortingStrategy}>
                    <div className="flex flex-col gap-2">
                      {gs.map((g, gi) => (
                        <GrupoArrastrable key={g.id} id={g.id}>
                          {(asa) => (
                            <div className={g.tipo === "simple" ? "flex gap-1" : "rounded-xl border border-verde/30 p-2"}>
                              {g.tipo === "simple" ? (
                                <>
                                  <div className="pt-2">{asa}</div>
                                  <div className="flex-1">
                                    <TarjetaItem
                                      it={g.items[0]} etiqueta={et[gi][0]}
                                      cambiar={(cambio) => cambiarGrupos(s.clave, (l) => l.map((x, i) => (i === gi ? { ...x, items: [{ ...x.items[0], ...cambio }] } : x)))}
                                      duplicar={() => cambiarGrupos(s.clave, (l) => [...l.slice(0, gi + 1), duplicarGrupo(g), ...l.slice(gi + 1)])}
                                      quitar={() => cambiarGrupos(s.clave, (l) => l.filter((_, i) => i !== gi))}
                                    />
                                    {gi < gs.length - 1 ? (
                                      <button onClick={() => cambiarGrupos(s.clave, (l) => unirConSiguiente(l, gi))} className="mt-1 text-xs text-verde/80">Unir con el siguiente en superserie</button>
                                    ) : null}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="mb-2 flex flex-wrap items-center gap-2">
                                    {asa}
                                    <select value={g.tipo} onChange={(e) => cambiarGrupos(s.clave, (l) => l.map((x, i) => (i === gi ? { ...x, tipo: e.target.value as Grupo["tipo"] } : x)))} className="rounded-lg border border-white/15 bg-[#111] px-2 py-1 text-xs font-semibold text-verde">
                                      <option value="superserie">{TIPOS_GRUPO.superserie}</option>
                                      <option value="circuito">{TIPOS_GRUPO.circuito}</option>
                                    </select>
                                    <input list="sug-series" value={g.rondas} onChange={(e) => cambiarGrupos(s.clave, (l) => l.map((x, i) => (i === gi ? { ...x, rondas: e.target.value } : x)))} placeholder="Rondas" className="w-20 rounded-lg border border-white/10 bg-negro px-2 py-1 text-xs" />
                                    <input list="sug-descanso" value={g.descanso} onChange={(e) => cambiarGrupos(s.clave, (l) => l.map((x, i) => (i === gi ? { ...x, descanso: e.target.value } : x)))} placeholder="Descanso entre rondas" className="w-40 rounded-lg border border-white/10 bg-negro px-2 py-1 text-xs" />
                                    <span className="flex-1" />
                                    <button onClick={() => cambiarGrupos(s.clave, (l) => [...l.slice(0, gi + 1), duplicarGrupo(g), ...l.slice(gi + 1)])} className="text-xs text-white/60">Duplicar</button>
                                    <button onClick={() => cambiarGrupos(s.clave, (l) => separar(l, gi))} className="text-xs text-white/60">Separar</button>
                                  </div>
                                  <div className="flex flex-col gap-2">
                                    {g.items.map((it, ii) => {
                                      const set = (items: Item[]) => cambiarGrupos(s.clave, (l) => l.map((x, i) => (i === gi ? { ...x, items } : x)).filter((x) => x.items.length > 0));
                                      return (
                                        <TarjetaItem
                                          key={it.id} it={it} etiqueta={et[gi][ii]}
                                          cambiar={(cambio) => set(g.items.map((y, j) => (j === ii ? { ...y, ...cambio } : y)))}
                                          duplicar={() => set([...g.items.slice(0, ii + 1), { ...it, id: nuevoId() }, ...g.items.slice(ii + 1)])}
                                          quitar={() => set(g.items.filter((_, j) => j !== ii))}
                                          subir={ii > 0 ? () => set(arrayMove(g.items, ii, ii - 1)) : undefined}
                                          bajar={ii < g.items.length - 1 ? () => set(arrayMove(g.items, ii, ii + 1)) : undefined}
                                        />
                                      );
                                    })}
                                  </div>
                                  <button onClick={() => setDestino({ seccion: s.clave, grupo: gi })} className="mt-2 text-xs text-verde">+ Ejercicio en esta {g.tipo}</button>
                                </>
                              )}
                            </div>
                          )}
                        </GrupoArrastrable>
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={() => setDestino({ seccion: s.clave, grupo: null })} className="rounded-lg border border-dashed border-white/25 px-3 py-2 text-xs">+ Ejercicio</button>
                  <button onClick={() => setDestino({ seccion: s.clave, grupo: null, tipo: "superserie" })} className="rounded-lg border border-dashed border-verde/40 px-3 py-2 text-xs text-verde">+ Superserie</button>
                  <button onClick={() => setDestino({ seccion: s.clave, grupo: null, tipo: "circuito" })} className="rounded-lg border border-dashed border-verde/40 px-3 py-2 text-xs text-verde">+ Circuito</button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Barra de acciones fija */}
      <div className="sticky bottom-16 z-20 flex flex-col gap-2 rounded-2xl border border-white/10 bg-negro/95 p-3 backdrop-blur">
        {msg.error ? <Aviso>{msg.error}</Aviso> : null}
        {msg.ok ? <Aviso tipo="ok">{msg.ok}</Aviso> : null}
        <div className="flex gap-2">
          <Boton variante="secundario" className="flex-1" disabled={pendiente || !sucio} onClick={() => guardar()}>
            {pendiente ? "Guardando…" : sucio ? "Guardar borrador" : "Borrador guardado"}
          </Boton>
          {!esPlantilla && estado !== "archivada" ? (
            <Boton className="flex-1" disabled={pendiente || !hayCambios} onClick={() => guardar(() => publicar(rutinaId))}>
              {textoPublicar}
            </Boton>
          ) : null}
        </div>
        {estado === "publicada" && hayCambios ? (
          <p className="text-xs text-white/50">El alumno sigue viendo la versión publicada hasta que pulses “Publicar cambios”.</p>
        ) : null}
      </div>

      {destino ? <Selector ejercicios={ejercicios} alElegir={elegido} alCerrar={() => setDestino(null)} /> : null}
    </div>
  );
}
