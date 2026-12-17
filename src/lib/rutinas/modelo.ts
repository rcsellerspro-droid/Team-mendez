/**
 * Modelo del contenido de una rutina (se guarda como JSON en la base).
 * Rutina → días o sesiones → secciones (calentamiento, movilidad, principal)
 * → grupos (ejercicio suelto, superserie o circuito) → ejercicios con parámetros.
 */
import { z } from "zod";

export const SECCIONES = [
  { clave: "calentamiento", titulo: "Calentamiento" },
  { clave: "movilidad", titulo: "Movilidad" },
  { clave: "principal", titulo: "Rutina principal" },
] as const;
export type ClaveSeccion = (typeof SECCIONES)[number]["clave"];

export const TIPOS_GRUPO = { simple: "Ejercicio", superserie: "Superserie", circuito: "Circuito" } as const;
export type TipoGrupo = keyof typeof TIPOS_GRUPO;

export const PARAMETROS = [
  { clave: "series", titulo: "Series", sugeridos: ["2", "3", "4", "5", "6"] },
  { clave: "repeticiones", titulo: "Repeticiones", sugeridos: ["6", "8", "10", "12", "15", "20"] },
  { clave: "tiempo", titulo: "Tiempo", sugeridos: ["20 s", "30 s", "45 s", "60 s", "5 min", "10 min"] },
  { clave: "distancia", titulo: "Distancia", sugeridos: ["10 m", "20 m", "50 m", "100 m", "400 m", "1 km"] },
  { clave: "descanso", titulo: "Descanso", sugeridos: ["30 s", "45 s", "60 s", "90 s", "120 s", "180 s"] },
  { clave: "carga", titulo: "Carga", sugeridos: ["Peso corporal", "5 kg", "10 kg", "20 kg", "RPE 7", "RPE 8"] },
  { clave: "rir", titulo: "RIR", sugeridos: ["0", "1", "2", "3", "4", "5"] },
  { clave: "tempo", titulo: "Tempo", sugeridos: ["2-0-1-0", "3-0-1-0", "3-1-1-0", "4-0-1-0"] },
] as const;
export type ClaveParametro = (typeof PARAMETROS)[number]["clave"];

const texto = (max: number) => z.string().max(max).default("");

export const esquemaItem = z.object({
  id: z.string().min(1).max(40),
  ejercicio_id: z.string().uuid(),
  nombre: z.string().min(1).max(200),
  series: texto(30),
  repeticiones: texto(30),
  tiempo: texto(30),
  distancia: texto(30),
  descanso: texto(30),
  carga: texto(40),
  rir: texto(10),
  tempo: texto(20),
  indicaciones: texto(500),
});
export type Item = z.infer<typeof esquemaItem>;

export const esquemaGrupo = z.object({
  id: z.string().min(1).max(40),
  tipo: z.enum(["simple", "superserie", "circuito"]),
  rondas: texto(20),
  descanso: texto(30),
  items: z.array(esquemaItem).min(1).max(12),
});
export type Grupo = z.infer<typeof esquemaGrupo>;

export const esquemaDia = z.object({
  id: z.string().min(1).max(40),
  titulo: z.string().trim().min(1, "Cada día o sesión necesita un nombre").max(60),
  secciones: z.object({
    calentamiento: z.array(esquemaGrupo).max(30),
    movilidad: z.array(esquemaGrupo).max(30),
    principal: z.array(esquemaGrupo).max(40),
  }),
});
export type Dia = z.infer<typeof esquemaDia>;

export const esquemaContenido = z.object({ dias: z.array(esquemaDia).max(14) });
export type Contenido = z.infer<typeof esquemaContenido>;

export const ORGANIZACIONES = {
  dias: "Por días de la semana",
  sesiones: "Por sesiones (A, B, C…)",
  mixta: "Días y sesiones",
} as const;
export type Organizacion = keyof typeof ORGANIZACIONES;

export const ESTADOS_RUTINA = {
  borrador: { texto: "Borrador", clase: "bg-white/10 text-white/70" },
  publicada: { texto: "Publicada", clase: "bg-verde/15 text-verde" },
  archivada: { texto: "Archivada", clase: "bg-white/5 text-white/40" },
} as const;
export type EstadoRutina = keyof typeof ESTADOS_RUTINA;

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Nombre sugerido para el siguiente día o sesión. */
export function tituloSiguiente(org: Organizacion, existentes: string[]): string {
  const letra = (i: number) => String.fromCharCode(65 + i);
  if (org === "dias") return DIAS.find((d) => !existentes.includes(d)) ?? `Día ${existentes.length + 1}`;
  if (org === "sesiones") {
    for (let i = 0; i < 26; i++) if (!existentes.includes(`Sesión ${letra(i)}`)) return `Sesión ${letra(i)}`;
  }
  const n = existentes.length;
  return `${DIAS[n % 7]} · Sesión ${letra(n)}`;
}

export function sugerenciasTitulo(org: Organizacion): string[] {
  const sesiones = ["A", "B", "C", "D", "E"].map((l) => `Sesión ${l}`);
  if (org === "dias") return DIAS;
  if (org === "sesiones") return sesiones;
  return DIAS.flatMap((d) => sesiones.slice(0, 3).map((s) => `${d} · ${s}`));
}

/**
 * Etiquetas tipo A, B1/B2… por sección: cada grupo es una letra; dentro de
 * una superserie o circuito, cada ejercicio lleva número.
 */
export function etiquetas(grupos: Grupo[]): string[][] {
  return grupos.map((g, i) => {
    const letra = String.fromCharCode(65 + (i % 26));
    return g.items.length === 1 && g.tipo === "simple" ? [letra] : g.items.map((_, j) => `${letra}${j + 1}`);
  });
}

let contador = 0;
export function nuevoId(): string {
  contador = (contador + 1) % 1_000_000;
  return `${Date.now().toString(36)}${contador.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function nuevoItem(ejercicio: { id: string; nombre: string }): Item {
  return {
    id: nuevoId(), ejercicio_id: ejercicio.id, nombre: ejercicio.nombre,
    series: "", repeticiones: "", tiempo: "", distancia: "", descanso: "", carga: "", rir: "", tempo: "", indicaciones: "",
  };
}

export function nuevoDia(titulo: string): Dia {
  return { id: nuevoId(), titulo, secciones: { calentamiento: [], movilidad: [], principal: [] } };
}

/** Une un grupo con el siguiente formando una superserie (A1/A2). */
export function unirConSiguiente(grupos: Grupo[], indice: number): Grupo[] {
  if (indice < 0 || indice >= grupos.length - 1) return grupos;
  const a = grupos[indice];
  const b = grupos[indice + 1];
  const unido: Grupo = {
    ...a,
    tipo: a.tipo === "circuito" || b.tipo === "circuito" ? "circuito" : "superserie",
    items: [...a.items, ...b.items],
  };
  return [...grupos.slice(0, indice), unido, ...grupos.slice(indice + 2)];
}

/** Separa un grupo en ejercicios sueltos. */
export function separar(grupos: Grupo[], indice: number): Grupo[] {
  const g = grupos[indice];
  const sueltos: Grupo[] = g.items.map((it, i) => ({
    id: i === 0 ? g.id : nuevoId(), tipo: "simple", rondas: "", descanso: "", items: [it],
  }));
  return [...grupos.slice(0, indice), ...sueltos, ...grupos.slice(indice + 1)];
}

/** Copia profunda de un grupo con identificadores nuevos (duplicar). */
export function duplicarGrupo(g: Grupo): Grupo {
  return { ...g, id: nuevoId(), items: g.items.map((it) => ({ ...it, id: nuevoId() })) };
}

export function contarEjercicios(c: Contenido): number {
  return c.dias.reduce(
    (t, d) => t + SECCIONES.reduce((s, sec) => s + d.secciones[sec.clave].reduce((x, g) => x + g.items.length, 0), 0),
    0,
  );
}

/** Lee contenido guardado tolerando versiones antiguas o vacías. */
export function leerContenido(valor: unknown): Contenido {
  const r = esquemaContenido.safeParse(valor);
  return r.success ? r.data : { dias: [] };
}
