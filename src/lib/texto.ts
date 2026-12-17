/** Normaliza texto para búsquedas: sin acentos, minúsculas, sin comodines. */
export function normalizarBusqueda(texto: string, max = 80): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[%_\\]/g, "")
    .trim()
    .slice(0, max);
}
