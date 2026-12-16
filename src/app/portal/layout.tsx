import Link from "next/link";
import type { ReactNode } from "react";
import { Marca } from "@/components/ui";
import { exigirAlumno } from "@/lib/auth";

// Solo se muestran las secciones que ya funcionan. Mi rutina, Mis evaluaciones,
// Mi progreso y Mi horario se agregan cuando sus módulos estén terminados.
const NAV = [
  { href: "/portal", texto: "Inicio" },
  { href: "/portal/perfil", texto: "Mi perfil" },
];

export default async function LayoutPortal({ children }: { children: ReactNode }) {
  await exigirAlumno();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-negro/90 px-4 py-3 backdrop-blur">
        <Link href="/portal"><Marca className="text-lg" /></Link>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 p-4 pb-24">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-2 border-t border-white/10 bg-negro/95 text-center text-xs backdrop-blur">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="py-4 text-white/70 hover:text-verde">{n.texto}</Link>
        ))}
      </nav>
    </div>
  );
}
