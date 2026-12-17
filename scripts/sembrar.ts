/**
 * Carga datos FICTICIOS para desarrollo y pruebas.
 *
 * - Local (npm run sembrar): crea también el administrador con 2FA ya configurado.
 * - Entorno de pruebas remoto: solo con SEMBRAR_REMOTO=si. El administrador se crea
 *   con ADMIN_EMAIL / ADMIN_CLAVE y configura su 2FA al entrar por primera vez.
 *
 * Nunca ejecutar contra un proyecto con alumnos reales.
 */
import { createClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";
import { mkdirSync, writeFileSync } from "node:fs";

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_SB);
if (!LOCAL && process.env.SEMBRAR_REMOTO !== "si") {
  throw new Error("Contra un proyecto remoto se exige SEMBRAR_REMOTO=si (solo entornos de prueba).");
}

const srv = createClient(URL_SB, SERVICIO, { auth: { persistSession: false } });

const ADMIN = LOCAL
  ? { email: "entrenador@teammendez.test", password: "Desarrollo2026!" }
  : { email: process.env.ADMIN_EMAIL ?? "", password: process.env.ADMIN_CLAVE ?? "" };
const CLAVE_ALUMNOS = LOCAL ? "Alumno2026!x" : (process.env.CLAVE_ALUMNOS_DEMO ?? "");
if (!ADMIN.email || ADMIN.password.length < 10 || CLAVE_ALUMNOS.length < 10) {
  throw new Error("Faltan ADMIN_EMAIL, ADMIN_CLAVE o CLAVE_ALUMNOS_DEMO (mínimo 10 caracteres).");
}

function dia(desplazamiento: number): string {
  const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/La_Paz" }));
  hoy.setDate(hoy.getDate() + desplazamiento);
  return hoy.toISOString().slice(0, 10);
}

async function crearUsuario(email: string, password: string) {
  const { data, error } = await srv.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return data.user.id;
}

const POLITICA = `BORRADOR PENDIENTE DE REVISIÓN LEGAL. No publicar con alumnos reales.

1. Responsable. TEAM MENDEZ trata tus datos para prestarte el servicio de entrenamiento personalizado.
2. Datos que tratamos. Identificación y contacto; plan, horario y asistencia; evaluaciones antropométricas y fotografías de progreso; información de salud relevante para el entrenamiento.
3. Finalidad. Planificar, personalizar y dar seguimiento a tu entrenamiento. No vendemos ni cedemos tus datos.
4. Acceso. Solo el entrenador administrador accede a tu información. Tú solo ves tus propios datos.
5. Fotografías. Se guardan de forma privada y se muestran solo con acceso autenticado.
6. Tus derechos. Puedes pedir acceso, corrección o eliminación de tus datos a tu entrenador.
7. Conservación. Conservamos tu historial mientras exista la relación y lo que exija la ley.`;

async function configurarTotpLocal() {
  const cli = createClient(URL_SB, ANON, { auth: { persistSession: false } });
  await cli.auth.signInWithPassword(ADMIN);
  const { data: alta, error: e2 } = await cli.auth.mfa.enroll({ factorType: "totp", friendlyName: "semilla" });
  if (e2 || !alta) throw e2;
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(alta.totp.secret) });
  const { error: e3 } = await cli.auth.mfa.challengeAndVerify({ factorId: alta.id, code: totp.generate() });
  if (e3) throw e3;
  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/admin-totp.txt", alta.totp.secret);
}

async function main() {
  const { count } = await srv.from("alumnos").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.log("La base ya tiene alumnos: solo se completan horarios y pagos que falten.");
    await complementar();
    return;
  }
  await srv.from("versiones_consentimiento").insert({ version: "0.1-borrador", contenido: POLITICA });

  const adminId = await crearUsuario(ADMIN.email, ADMIN.password);
  await srv.from("perfiles").insert({ id: adminId, rol: "admin" });
  if (LOCAL) await configurarTotpLocal();

  const { data: version } = await srv.from("versiones_consentimiento").select("id").single();

  const alumnos = [
    { nombres: "Valeria", apellidos: "Quispe Rojas", sexo: "F", nac: "1995-04-12", plan: "LUN_VIE", precio: 1000, ini: dia(-10), fin: dia(20), cuenta: "alumna1@teammendez.test", objetivo: "Pérdida de grasa" },
    { nombres: "Diego", apellidos: "Mamani Flores", sexo: "M", nac: "1990-09-03", plan: "LUN_MIE_VIE", precio: 700, ini: dia(-28), fin: dia(2), cuenta: "alumno2@teammendez.test", objetivo: "Aumento de masa muscular" },
    { nombres: "Camila", apellidos: "Sánchez Vargas", sexo: "F", nac: "1988-01-25", plan: "LUN_MIE_VIE", precio: 650, ini: dia(-33), fin: dia(-3), cuenta: null, objetivo: "Recomposición corporal" },
    { nombres: "Andrés", apellidos: "Gutiérrez Choque", sexo: "M", nac: "2001-11-30", plan: "LUN_VIE", precio: 900, ini: dia(-5), fin: dia(25), cuenta: null, objetivo: "Aumento de masa muscular" },
    { nombres: "Lucía", apellidos: "Ortiz Mendoza", sexo: "F", nac: "1979-07-08", plan: "LUN_VIE", precio: 1000, ini: dia(-29), fin: dia(0), cuenta: null, objetivo: "Pérdida de grasa" },
    { nombres: "Javier", apellidos: "Torrez Limachi", sexo: "M", nac: "1984-02-17", plan: "LUN_MIE_VIE", precio: 700, ini: dia(-70), fin: dia(-40), cuenta: null, objetivo: "Salud general", inactivo: true },
  ];

  for (const [i, a] of alumnos.entries()) {
    const email = a.cuenta ?? `${a.nombres.toLowerCase()}.ficticio@teammendez.test`;
    const { data: fila, error } = await srv
      .from("alumnos")
      .insert({
        nombres: a.nombres, apellidos: a.apellidos, fecha_nacimiento: a.nac, sexo: a.sexo,
        whatsapp: `7000000${i}`, email, plan: a.plan, objetivo: a.objetivo, inactivo: a.inactivo ?? false,
      })
      .select("id")
      .single();
    if (error) throw error;
    await srv.from("precios_alumno").insert({ alumno_id: fila.id, precio_mensual_bs: a.precio, vigente_desde: a.ini });
    await srv.from("periodos_mensualidad").insert({ alumno_id: fila.id, fecha_inicio: a.ini, fecha_vencimiento: a.fin });
    if (a.cuenta) {
      const uid = await crearUsuario(a.cuenta, CLAVE_ALUMNOS);
      await srv.from("perfiles").insert({ id: uid, rol: "alumno" });
      await srv.from("alumnos").update({ usuario_id: uid }).eq("id", fila.id);
      await srv.from("consentimientos").insert({ usuario_id: uid, version_id: version!.id });
    }
  }
  await complementar();
  console.log("Datos ficticios cargados.");
  console.log(`Admin: ${ADMIN.email}${LOCAL ? " (TOTP en .local/admin-totp.txt)" : " (configura el 2FA al entrar)"}`);
  console.log("Alumnos con cuenta: alumna1@teammendez.test y alumno2@teammendez.test");
}

// Horarios y pagos ficticios (módulos 1.3–1.5). Idempotente: solo agrega lo que falta.
const HORAS: Record<string, string> = {
  Valeria: "06:00", Diego: "07:00", Camila: "18:30", "Andrés": "14:40", "Lucía": "06:00", Javier: "19:00",
};
// Quién ya pagó su período actual (Diego y Lucía quedan pendientes al vencer).
const PAGADOS: Record<string, "qr" | "efectivo" | "transferencia"> = {
  Valeria: "qr", "Andrés": "efectivo", Javier: "transferencia",
};

async function complementar() {
  const { data: alumnos, error } = await srv.from("alumnos").select("id, nombres, plan, creado_en");
  if (error) throw error;
  for (const a of alumnos ?? []) {
    const { count } = await srv.from("horario_versiones").select("id", { count: "exact", head: true }).eq("alumno_id", a.id);
    if (!count && HORAS[a.nombres]) {
      const dias = a.plan === "LUN_VIE" ? [1, 2, 3, 4, 5] : [1, 3, 5];
      const { data: v, error: ev } = await srv
        .from("horario_versiones")
        .insert({ alumno_id: a.id, plan: a.plan, vigente_desde: dia(-90) })
        .select("id")
        .single();
      if (ev) throw ev;
      const { error: eb } = await srv.from("horario_bloques").insert(
        dias.map((d) => ({ version_id: v.id, dia_semana: d, hora_inicio: HORAS[a.nombres], duracion_min: 60 })),
      );
      if (eb) throw eb;
    }
    const metodo = PAGADOS[a.nombres];
    if (metodo) {
      const { data: periodos } = await srv
        .from("periodos_mensualidad")
        .select("id, precio_bs, fecha_inicio")
        .eq("alumno_id", a.id);
      for (const p of periodos ?? []) {
        const { count: pagos } = await srv.from("pagos").select("id", { count: "exact", head: true }).eq("periodo_id", p.id);
        if (!pagos) {
          const { error: ep } = await srv.from("pagos").insert({
            periodo_id: p.id, alumno_id: a.id, monto_bs: p.precio_bs, metodo,
            fecha_pago: p.fecha_inicio <= dia(0) ? p.fecha_inicio : dia(0), notas: "Pago ficticio",
          });
          if (ep) throw ep;
        }
      }
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
