import { ESTADOS, type Estado } from "@/lib/etiquetas";

export function InsigniaEstado({ estado }: { estado: Estado }) {
  const e = ESTADOS[estado];
  return (
    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${e.clase}`}>
      {e.texto}
    </span>
  );
}

export function Avatar({ nombre, url }: { nombre: string; url?: string | null }) {
  const iniciales = nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="h-11 w-11 rounded-full object-cover" />;
  }
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-white/80">
      {iniciales}
    </span>
  );
}
