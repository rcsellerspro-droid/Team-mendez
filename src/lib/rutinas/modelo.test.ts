import { describe, expect, it } from "vitest";
import { contarEjercicios, esquemaContenido, etiquetas, nuevoDia, nuevoItem, separar, tituloSiguiente, unirConSiguiente, type Grupo } from "./modelo";

const ej = (n: string) => ({ id: "00000000-0000-4000-8000-00000000000" + n, nombre: `Ejercicio ${n}` });
const simple = (n: string): Grupo => ({ id: `g${n}`, tipo: "simple", rondas: "", descanso: "", items: [nuevoItem(ej(n))] });

describe("modelo de rutina", () => {
  it("etiqueta grupos A, B y superseries B1/B2", () => {
    const grupos = unirConSiguiente([simple("1"), simple("2"), simple("3")], 1);
    expect(grupos.map((g) => g.tipo)).toEqual(["simple", "superserie"]);
    expect(etiquetas(grupos)).toEqual([["A"], ["B1", "B2"]]);
  });
  it("separar deshace la superserie sin perder ejercicios", () => {
    const unidos = unirConSiguiente([simple("1"), simple("2")], 0);
    const sueltos = separar(unidos, 0);
    expect(sueltos.map((g) => g.items[0].nombre)).toEqual(["Ejercicio 1", "Ejercicio 2"]);
  });
  it("sugiere el siguiente día o sesión", () => {
    expect(tituloSiguiente("dias", ["Lunes"])).toBe("Martes");
    expect(tituloSiguiente("sesiones", ["Sesión A", "Sesión B"])).toBe("Sesión C");
  });
  it("valida el contenido y cuenta ejercicios", () => {
    const dia = nuevoDia("Lunes");
    dia.secciones.principal = [simple("1"), simple("2")];
    dia.secciones.calentamiento = [simple("3")];
    const c = esquemaContenido.parse({ dias: [dia] });
    expect(contarEjercicios(c)).toBe(3);
    expect(esquemaContenido.safeParse({ dias: [{ ...dia, titulo: " " }] }).success).toBe(false);
  });
});
