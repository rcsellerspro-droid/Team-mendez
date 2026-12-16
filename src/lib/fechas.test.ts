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
