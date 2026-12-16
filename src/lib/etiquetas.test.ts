import { describe, expect, it } from "vitest";
import { edadEn, enlaceWhatsApp } from "./etiquetas";

describe("edad", () => {
  it("no suma el año antes del cumpleaños", () => {
    expect(edadEn("2000-06-15", "2027-06-14")).toBe(26);
    expect(edadEn("2000-06-15", "2027-06-15")).toBe(27);
  });
});

describe("enlace de WhatsApp", () => {
  it("agrega el código de Bolivia si falta", () => {
    expect(enlaceWhatsApp("70012345")).toBe("https://wa.me/59170012345");
    expect(enlaceWhatsApp("+591 700 12345", "Hola")).toBe(
      "https://wa.me/59170012345?text=Hola",
    );
  });
});
