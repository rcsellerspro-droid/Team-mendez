export const PLANES = {
  LUN_VIE: "Lunes a viernes (5 días)",
  LUN_MIE_VIE: "Lunes, miércoles y viernes (3 días)",
} as const;
export type Plan = keyof typeof PLANES;

export const ESTADOS = {
  activa: { texto: "Activa", clase: "bg-verde/15 text-verde" },
  proxima_a_vencer: { texto: "Próxima a vencer", clase: "bg-amber-400/15 text-amber-300" },
  vencida: { texto: "Vencida", clase: "bg-red-500/15 text-red-400" },
  inactiva: { texto: "Inactiva", clase: "bg-white/10 text-white/60" },
  sin_periodo: { texto: "Sin período", clase: "bg-white/10 text-white/60" },
} as const;
export type Estado = keyof typeof ESTADOS;

export function formatoBs(monto: number): string {
  return `Bs ${monto.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Edad cumplida en una fecha dada (ambas en AAAA-MM-DD). */
export function edadEn(nacimientoIso: string, fechaIso: string): number {
  const [an, mn, dn] = nacimientoIso.split("-").map(Number);
  const [a, m, d] = fechaIso.split("-").map(Number);
  let edad = a - an;
  if (m < mn || (m === mn && d < dn)) edad--;
  return edad;
}

/** Enlace de WhatsApp a partir del número registrado. */
export function enlaceWhatsApp(numero: string, texto?: string): string {
  const digitos = numero.replace(/\D/g, "");
  const conPais = digitos.startsWith("591") ? digitos : `591${digitos}`;
  const q = texto ? `?text=${encodeURIComponent(texto)}` : "";
  return `https://wa.me/${conPais}${q}`;
}
