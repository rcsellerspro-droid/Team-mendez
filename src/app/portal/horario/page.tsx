import { Tarjeta } from "@/components/ui";
import { exigirAlumno } from "@/lib/auth";
import { DIAS_SEMANA, diaCalendarioLaPaz, horaCorta } from "@/lib/fechas";

export default async function MiHorario() {
  const { supabase, user } = await exigirAlumno();
  const { data: alumno } = await supabase.from("alumnos").select("id").eq("usuario_id", user.id).single();
  const { data: versiones } = await supabase
    .from("horario_versiones")
    .select("id, vigente_desde, horario_bloques(dia_semana, hora_inicio, duracion_min)")
    .eq("alumno_id", alumno?.id ?? "")
    .order("vigente_desde", { ascending: false });
  const hoyIso = diaCalendarioLaPaz();
  const vigente = (versiones ?? []).find((v) => v.vigente_desde <= hoyIso);
  const bloques = [...(vigente?.horario_bloques ?? [])].sort((a, b) => a.dia_semana - b.dia_semana);

  const fin = (h: string, m: number) => {
    const [hh, mm] = h.split(":").map(Number);
    const t = hh * 60 + mm + m;
    return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Mi horario</h1>
      {bloques.length === 0 ? (
        <p className="text-sm text-white/60">Tu entrenador todavía no registró tu horario.</p>
      ) : (
        <Tarjeta>
          <ul className="flex flex-col divide-y divide-white/10">
            {bloques.map((b) => (
              <li key={b.dia_semana} className="flex justify-between py-3 text-sm">
                <span>{DIAS_SEMANA[b.dia_semana]}</span>
                <span className="font-semibold">{horaCorta(b.hora_inicio)} a {fin(b.hora_inicio, b.duracion_min)}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}
