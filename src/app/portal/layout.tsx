import Link from "next/link";
import type { ReactNode } from "react";
import { Marca } from "@/components/ui";
import { exigirAlumno } from "@/lib/auth";

// Mis evaluaciones y Mi progreso se agregan cuando su módulo (fase 2) esté terminado.
const NAV = [
  { href: "/portal", texto: "Inicio" },
  { href: "/portal/rutina", texto: "Mi rutina" },
  { href: "/portal/horario", texto: "Mi horario" },
  { href: "/portal/perfil", texto: "Mi perfil" },
];

export default async function LayoutPortal({ children }: { children: ReactNode }) {
  const { supabase } = await exigirAlumno();
  const { count } = await supabase.from("notificaciones").select("id", { count: "exact", head: true }).is("leida_en", null);
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-negro/90 px-4 py-3 backdrop-blur">
        <Link href="/portal"><Marca className="text-lg" /></Link>
        <Link href="/portal/notificaciones" className="relative p-1 text-white/80" aria-label={`Notificaciones${count ? `: ${count} sin leer` : ""}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {count ? <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-verde px-1 text-[11px] font-bold text-negro">{count}</span> : null}
        </Link>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 p-4 pb-24">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-white/10 bg-negro/95 text-center text-xs backdrop-blur">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="py-4 text-white/70 hover:text-verde">{n.texto}</Link>
        ))}
      </nav>
    </div>
  );
}
