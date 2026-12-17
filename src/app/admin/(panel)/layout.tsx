import Link from "next/link";
import type { ReactNode } from "react";
import { Marca } from "@/components/ui";
import { exigirAdmin } from "@/lib/auth";

const NAV = [
  { href: "/admin", texto: "Inicio" },
  { href: "/admin/alumnos", texto: "Alumnos" },
  { href: "/admin/rutinas", texto: "Rutinas" },
  { href: "/admin/biblioteca", texto: "Biblioteca" },
];

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  await exigirAdmin();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-negro/90 px-4 py-3 backdrop-blur">
        <Link href="/admin"><Marca className="text-lg" /></Link>
        <form action="/salir" method="post">
          <button className="text-sm text-white/60 hover:text-blanco">Salir</button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-white/10 bg-negro/95 text-center text-xs backdrop-blur">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="py-4 text-white/70 hover:text-verde">
            {n.texto}
          </Link>
        ))}
      </nav>
    </div>
  );
}
