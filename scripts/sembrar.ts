/**
 * Carga datos FICTICIOS en el entorno local de desarrollo.
 * Nunca ejecutar contra producción: se niega si la URL no es local.
 *
 * Uso: npm run sembrar
 */
import { createClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";
import { mkdirSync, writeFileSync } from "node:fs";

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_SB)) {
  throw new Error("Este script solo se ejecuta contra Supabase local.");
}

const srv = createClient(URL_SB, SERVICIO, { auth: { persistSession: false } });

export const ADMIN = { email: "entrenador@teammendez.test", password: "Desarrollo2026!" };
const CLAVE_ALUMNOS = "Alumno2026!x";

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

async function main() {
  await srv.from("versiones_consentimiento").insert({ version: "0.1-borrador", contenido: POLITICA });

  // Administrador con 2FA (TOTP) ya configurado.
  const adminId = await crearUsuario(ADMIN.email, ADMIN.password);
  await srv.from("perfiles").insert({ id: adminId, rol: "admin" });
  const cli = createClient(URL_SB, ANON, { auth: { persistSession: false } });
  await cli.auth.signInWithPassword(ADMIN);
  const { data: alta, error: e2 } = await cli.auth.mfa.enroll({ factorType: "totp", friendlyName: "semilla" });
  if (e2 || !alta) throw e2;
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(alta.totp.secret) });
  const { error: e3 } = await cli.auth.mfa.challengeAndVerify({ factorId: alta.id, code: totp.generate() });
  if (e3) throw e3;
  mkdirSync(".local", { recursive: true });
  writeFileSync(".local/admin-totp.txt", alta.totp.secret);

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
  console.log("Datos ficticios cargados.");
  console.log(`Admin: ${ADMIN.email} / ${ADMIN.password} (TOTP en .local/admin-totp.txt)`);
  console.log(`Alumnos con cuenta: alumna1@ / alumno2@teammendez.test, clave ${CLAVE_ALUMNOS}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
