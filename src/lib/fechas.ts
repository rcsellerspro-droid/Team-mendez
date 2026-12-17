/**
 * Utilidades de fecha y hora de TEAM MENDEZ.
 *
 * Reglas del proyecto:
 * - Zona horaria: America/La_Paz (UTC−4, sin horario de verano).
 * - Fechas visibles: DD/MM/AAAA.
 * - Horas visibles: formato de 24 horas (HH:MM).
 */

export const ZONA_HORARIA = "America/La_Paz";

function partes(fecha: Date): Record<string, string> {
  const formato = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(
    formato.formatToParts(fecha).map((p) => [p.type, p.value]),
  );
}

/** Fecha visible en La Paz con formato DD/MM/AAAA. */
export function formatearFecha(fecha: Date): string {
  const p = partes(fecha);
  return `${p.day}/${p.month}/${p.year}`;
}

/** Hora visible en La Paz con formato de 24 horas (HH:MM). */
export function formatearHora(fecha: Date): string {
  const p = partes(fecha);
  return `${p.hour}:${p.minute}`;
}

/**
 * Día calendario en La Paz como texto ISO (AAAA-MM-DD), apto para
 * columnas DATE de la base de datos. No depende de la zona del servidor.
 */
export function diaCalendarioLaPaz(instante: Date = new Date()): string {
  const p = partes(instante);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Convierte un día ISO (AAAA-MM-DD) al formato visible DD/MM/AAAA. */
export function isoAFechaVisible(diaIso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(diaIso);
  if (!m) throw new Error(`Fecha ISO no válida: ${diaIso}`);
  return `${m[3]}/${m[2]}/${m[1]}`;
}

const MS_DIA = 86_400_000;
function isoADate(diaIso: string): Date {
  const [a, m, d] = diaIso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}
function dateAIso(f: Date): string {
  return f.toISOString().slice(0, 10);
}

/** Suma (o resta) días a un día ISO. */
export function sumarDias(diaIso: string, dias: number): string {
  return dateAIso(new Date(isoADate(diaIso).getTime() + dias * MS_DIA));
}

/**
 * Vencimiento sugerido para un período que empieza en `inicioIso`:
 * el mismo día del mes siguiente menos uno (01/01 → 31/01, 15/01 → 14/02).
 * Si el mes siguiente es más corto, se usa su último día menos nada:
 * 31/01 → 28/02 (o 29/02 en bisiesto).
 */
export function vencimientoSugerido(inicioIso: string): string {
  const f = isoADate(inicioIso);
  const a = f.getUTCFullYear();
  const m = f.getUTCMonth();
  const d = f.getUTCDate();
  const ultimoSiguiente = new Date(Date.UTC(a, m + 2, 0)).getUTCDate();
  if (d > ultimoSiguiente) return dateAIso(new Date(Date.UTC(a, m + 1, ultimoSiguiente)));
  return sumarDias(dateAIso(new Date(Date.UTC(a, m + 1, d))), -1);
}

/** Lunes de la semana del día dado (semana de lunes a domingo). */
export function lunesDeLaSemana(diaIso: string): string {
  const dow = isoADate(diaIso).getUTCDay(); // 0 = domingo
  return sumarDias(diaIso, dow === 0 ? -6 : 1 - dow);
}

export const DIAS_SEMANA = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;

/** Día de la semana ISO (1 = lunes … 7 = domingo). */
export function diaSemanaIso(diaIso: string): number {
  const dow = isoADate(diaIso).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** "14:40:00" → "14:40" */
export function horaCorta(hora: string): string {
  return hora.slice(0, 5);
}
