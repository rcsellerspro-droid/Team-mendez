import type { ComponentProps, ReactNode } from "react";

export function Marca({ className = "" }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      TEAM <span className="text-verde">MENDEZ</span>
    </span>
  );
}

export function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-white/[0.03] p-4 ${className}`}>
      {children}
    </section>
  );
}

export function Boton({ className = "", variante = "primario", ...props }: ComponentProps<"button"> & { variante?: "primario" | "secundario" }) {
  const estilos =
    variante === "primario"
      ? "bg-verde text-negro hover:brightness-110"
      : "border border-white/20 text-blanco hover:bg-white/5";
  return (
    <button
      className={`rounded-xl px-4 py-3 text-sm font-semibold transition disabled:opacity-50 ${estilos} ${className}`}
      {...props}
    />
  );
}

export function Campo({
  etiqueta,
  ayuda,
  ...props
}: ComponentProps<"input"> & { etiqueta: string; ayuda?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-white/70">{etiqueta}</span>
      <input
        className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-3 text-base text-blanco outline-none focus:border-verde"
        {...props}
      />
      {ayuda ? <span className="text-xs text-white/50">{ayuda}</span> : null}
    </label>
  );
}

export function Selector({
  etiqueta,
  children,
  ...props
}: ComponentProps<"select"> & { etiqueta: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="text-white/70">{etiqueta}</span>
      <select
        className="rounded-xl border border-white/15 bg-[#111] px-3 py-3 text-base text-blanco outline-none focus:border-verde"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "ok" | "info"; children: ReactNode }) {
  const estilos = {
    error: "border-red-500/40 bg-red-500/10 text-red-300",
    ok: "border-verde/40 bg-verde/10 text-verde",
    info: "border-white/15 bg-white/5 text-white/80",
  }[tipo];
  return <p className={`rounded-xl border px-3 py-2 text-sm ${estilos}`}>{children}</p>;
}
