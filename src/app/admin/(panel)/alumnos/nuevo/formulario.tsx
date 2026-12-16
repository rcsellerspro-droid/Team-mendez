"use client";

import Link from "next/link";
import { useActionState } from "react";
import { TarjetaInvitacion } from "@/components/invitacion";
import { Aviso, Boton, Campo, Selector } from "@/components/ui";
import { PLANES } from "@/lib/etiquetas";
import { crearAlumno, type ResultadoAlta } from "./acciones";

export function FormularioAlumno({ hoy }: { hoy: string }) {
  const [estado, accion, pendiente] = useActionState<ResultadoAlta, FormData>(crearAlumno, {});

  if (estado.alumnoId && estado.enlace) {
    return (
      <div className="flex flex-col gap-4">
        <Aviso tipo="ok">Alumno registrado.</Aviso>
        <TarjetaInvitacion
          nombre={estado.nombre!}
          whatsapp={estado.whatsapp!}
          enlace={estado.enlace}
          expira={estado.expira!}
        />
        <Link href={`/admin/alumnos/${estado.alumnoId}`} className="text-center text-sm text-verde underline">
          Ver ficha del alumno
        </Link>
      </div>
    );
  }

  return (
    <form action={accion} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-semibold text-white/80">Datos personales</legend>
        <Campo etiqueta="Nombres" name="nombres" required />
        <Campo etiqueta="Apellidos" name="apellidos" required />
        <Campo etiqueta="Fecha de nacimiento" name="fecha_nacimiento" type="date" required />
        <Selector etiqueta="Sexo" name="sexo" required defaultValue="">
          <option value="" disabled>Elegir…</option>
          <option value="F">Femenino</option>
          <option value="M">Masculino</option>
        </Selector>
        <Campo etiqueta="WhatsApp" name="whatsapp" type="tel" placeholder="70012345" required />
        <Campo etiqueta="Correo electrónico" name="email" type="email" required ayuda="El alumno no podrá cambiarlo." />
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 mt-2 text-sm font-semibold text-white/80">Plan y mensualidad</legend>
        <Selector etiqueta="Plan" name="plan" required defaultValue="">
          <option value="" disabled>Elegir…</option>
          {Object.entries(PLANES).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Selector>
        <Campo etiqueta="Precio mensual acordado (Bs)" name="precio" type="number" min="1" step="0.01" required />
        <Campo etiqueta="Fecha de inicio" name="fecha_inicio" type="date" defaultValue={hoy} required />
        <Campo etiqueta="Fecha de vencimiento" name="fecha_vencimiento" type="date" required ayuda="Ambas fechas cuentan como días activos." />
        <Campo etiqueta="Objetivo principal" name="objetivo" />
      </fieldset>
      {estado.error ? <Aviso>{estado.error}</Aviso> : null}
      <Boton type="submit" disabled={pendiente}>
        {pendiente ? "Guardando…" : "Registrar alumno y generar invitación"}
      </Boton>
    </form>
  );
}
