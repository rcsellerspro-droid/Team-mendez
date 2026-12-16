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
