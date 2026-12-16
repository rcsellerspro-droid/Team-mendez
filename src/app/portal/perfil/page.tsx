import type { ReactNode } from "react";
import { Tarjeta } from "@/components/ui";
import { exigirAlumno } from "@/lib/auth";
import { PLANES, type Plan } from "@/lib/etiquetas";
import { formatearFecha, formatearHora, isoAFechaVisible } from "@/lib/fechas";
import { cerrarSesion } from "./acciones";
import { FormContrasena, FormWhatsapp } from "./formularios";

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-white/50">{etiqueta}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function dispositivo(ua: string | null): string {
  if (!ua) return "Dispositivo desconocido";
  if (/iPhone|iPad/.test(ua)) return "iPhone / iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Windows/.test(ua)) return "Windows";
  if (/Mac OS/.test(ua)) return "Mac";
  return "Navegador";
}

export default async function Perfil() {
  const { supabase, user } = await exigirAlumno();
  const [{ data: a }, { data: sesiones }, { data: claims }] = await Promise.all([
    supabase.from("alumnos").select("nombres, apellidos, email, fecha_nacimiento, sexo, plan, whatsapp").eq("usuario_id", user.id).single(),
    supabase.rpc("mis_sesiones"),
    supabase.auth.getClaims(),
  ]);
  const sesionActual = (claims?.claims as { session_id?: string } | undefined)?.session_id;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Mi perfil</h1>
      {a ? (
        <Tarjeta>
          <dl className="divide-y divide-white/10">
            <Dato etiqueta="Nombre">{a.nombres} {a.apellidos}</Dato>
            <Dato etiqueta="Correo">{a.email}</Dato>
            <Dato etiqueta="Nacimiento">{isoAFechaVisible(a.fecha_nacimiento)}</Dato>
            <Dato etiqueta="Sexo">{a.sexo === "F" ? "Femenino" : "Masculino"}</Dato>
            <Dato etiqueta="Plan">{PLANES[a.plan as Plan]}</Dato>
          </dl>
          <p className="mt-2 text-xs text-white/40">Para corregir estos datos, habla con tu entrenador.</p>
        </Tarjeta>
      ) : null}
      <Tarjeta><FormWhatsapp actual={a?.whatsapp ?? ""} /></Tarjeta>
      <Tarjeta><FormContrasena /></Tarjeta>
      <Tarjeta>
        <h2 className="mb-2 font-semibold">Sesiones activas</h2>
        <ul className="flex flex-col divide-y divide-white/10">
          {(sesiones ?? []).map((s: { id: string; actualizada_en: string; user_agent: string | null }) => {
            const f = new Date(s.actualizada_en);
            return (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  {dispositivo(s.user_agent)}
                  {s.id === sesionActual ? <span className="ml-2 text-xs text-verde">(esta)</span> : null}
                  <span className="block text-xs text-white/50">Última actividad {formatearFecha(f)} {formatearHora(f)}</span>
                </span>
                {s.id !== sesionActual ? (
                  <form action={cerrarSesion}>
                    <input type="hidden" name="sesion" value={s.id} />
                    <button className="text-xs text-red-400">Cerrar</button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <form action="/salir" method="post">
            <button className="w-full rounded-xl border border-white/20 py-2.5 text-sm">Cerrar sesión</button>
          </form>
          <form action="/salir?todas=1" method="post">
            <button className="w-full rounded-xl border border-red-500/40 py-2.5 text-sm text-red-400">Cerrar todas</button>
          </form>
        </div>
      </Tarjeta>
    </div>
  );
}
