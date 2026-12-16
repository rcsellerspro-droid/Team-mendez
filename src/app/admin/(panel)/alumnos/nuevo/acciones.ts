"use server";

import { z } from "zod";
import { exigirAdmin } from "@/lib/auth";
import { crearInvitacion } from "@/lib/invitaciones/crear";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

const esquema = z
  .object({
    nombres: z.string().trim().min(1, "Escribe los nombres"),
    apellidos: z.string().trim().min(1, "Escribe los apellidos"),
    fecha_nacimiento: fecha,
    sexo: z.enum(["M", "F"], { message: "Elige el sexo" }),
    whatsapp: z.string().trim().regex(/^\+?[0-9 ]{7,20}$/, "Número de WhatsApp no válido"),
    email: z.string().trim().toLowerCase().email("Correo no válido"),
    plan: z.enum(["LUN_VIE", "LUN_MIE_VIE"], { message: "Elige el plan" }),
    precio: z.coerce.number().positive("El precio debe ser mayor que 0"),
    fecha_inicio: fecha,
    fecha_vencimiento: fecha,
    objetivo: z.string().trim().max(500),
  })
  .refine((d) => d.fecha_vencimiento >= d.fecha_inicio, {
    message: "El vencimiento no puede ser anterior al inicio",
  });

export type ResultadoAlta = {
  error?: string;
  alumnoId?: string;
  nombre?: string;
  whatsapp?: string;
  enlace?: string;
  expira?: string;
};

export async function crearAlumno(_p: ResultadoAlta, datos: FormData): Promise<ResultadoAlta> {
  const { supabase, user } = await exigirAdmin();
  const r = esquema.safeParse(Object.fromEntries(datos));
  if (!r.success) return { error: r.error.issues[0].message };
  const d = r.data;

  const { data: alumno, error } = await supabase
    .from("alumnos")
    .insert({
      nombres: d.nombres,
      apellidos: d.apellidos,
      fecha_nacimiento: d.fecha_nacimiento,
      sexo: d.sexo,
      whatsapp: d.whatsapp,
      email: d.email,
      plan: d.plan,
      objetivo: d.objetivo,
    })
    .select("id")
    .single();
  if (error || !alumno) {
    return {
      error: error?.code === "23505" ? "Ya existe un alumno con ese correo." : "No se pudo guardar el alumno.",
    };
  }

  const precio = await supabase.from("precios_alumno").insert({
    alumno_id: alumno.id,
    precio_mensual_bs: d.precio,
    vigente_desde: d.fecha_inicio,
  });
  const periodo = await supabase.from("periodos_mensualidad").insert({
    alumno_id: alumno.id,
    fecha_inicio: d.fecha_inicio,
    fecha_vencimiento: d.fecha_vencimiento,
  });
  if (precio.error || periodo.error) {
    return { error: "El alumno se creó, pero faltó guardar el precio o el período. Revísalo en su ficha.", alumnoId: alumno.id };
  }

  const inv = await crearInvitacion(supabase, alumno.id, user.id);
  return {
    alumnoId: alumno.id,
    nombre: d.nombres,
    whatsapp: d.whatsapp,
    enlace: inv.enlace,
    expira: inv.expira,
    error: inv.error,
  };
}
