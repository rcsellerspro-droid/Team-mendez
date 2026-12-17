import { describe, expect, it } from "vitest";
import {
  diaCalendarioLaPaz,
  formatearFecha,
  formatearHora,
  isoAFechaVisible,
} from "./fechas";

describe("fechas en America/La_Paz", () => {
  it("formatea fechas como DD/MM/AAAA", () => {
    expect(formatearFecha(new Date("2027-01-31T15:00:00Z"))).toBe("31/01/2027");
  });

  it("usa 24 horas", () => {
    // 18:40 UTC = 14:40 en La Paz
    expect(formatearHora(new Date("2027-01-04T18:40:00Z"))).toBe("14:40");
  });

  it("calcula el día en La Paz, no en UTC", () => {
    // 01/02/2027 02:00 UTC todavía es 31/01/2027 22:00 en La Paz
    expect(diaCalendarioLaPaz(new Date("2027-02-01T02:00:00Z"))).toBe("2027-01-31");
    // 01/02/2027 04:00 UTC es 01/02/2027 00:00 en La Paz
    expect(diaCalendarioLaPaz(new Date("2027-02-01T04:00:00Z"))).toBe("2027-02-01");
  });

  it("convierte días ISO al formato visible", () => {
    expect(isoAFechaVisible("2027-02-04")).toBe("04/02/2027");
    expect(() => isoAFechaVisible("04/02/2027")).toThrow();
  });
});

import { diaSemanaIso, lunesDeLaSemana, sumarDias, vencimientoSugerido } from "./fechas";

describe("cálculos de calendario", () => {
  it("ejemplo del documento: 31/01 + 4 días = 04/02", () => {
    expect(sumarDias("2026-01-31", 4)).toBe("2026-02-04");
  });
  it("vencimiento sugerido: un mes menos un día", () => {
    expect(vencimientoSugerido("2026-01-01")).toBe("2026-01-31");
    expect(vencimientoSugerido("2026-01-15")).toBe("2026-02-14");
    expect(vencimientoSugerido("2026-12-20")).toBe("2027-01-19");
    expect(vencimientoSugerido("2026-01-31")).toBe("2026-02-28");
    expect(vencimientoSugerido("2028-01-31")).toBe("2028-02-29");
  });
  it("semana de lunes a domingo", () => {
    expect(lunesDeLaSemana("2026-12-17")).toBe("2026-12-14");
    expect(lunesDeLaSemana("2026-12-20")).toBe("2026-12-14");
    expect(lunesDeLaSemana("2026-12-14")).toBe("2026-12-14");
    expect(diaSemanaIso("2026-12-20")).toBe(7);
  });
});
