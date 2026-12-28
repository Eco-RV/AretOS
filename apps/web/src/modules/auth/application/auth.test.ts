import { describe, expect, it } from "vitest";
import { inviteInPath, passwordProblem, safeNext, signInPath } from "./auth";

describe("volver a donde iba después de entrar", () => {
  it("conserva los parámetros: el enlace de un grupo no pierde el código", () => {
    const url = new URL(signInPath("/grupos", "?unirme=ABC123&x=1"), "https://aret.test");
    expect(safeNext(url.searchParams.get("siguiente"))).toBe("/grupos?unirme=ABC123&x=1");
  });

  it.each([null, "", "grupos", "https://otro.test", "//otro.test", "/\\otro.test", "/\t/otro.test"])("%j va al inicio", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});

it("reconoce el código en el enlace de invitación", () => {
  expect(inviteInPath("/unirme/abc123def456?ir=%2Fpaseos%2F1")).toBe("ABC123DEF456");
  for (const other of ["/", "/unirme/", "/unirme/abc123/x", "/grupos?unirme=ABC123"]) expect(inviteInPath(other)).toBeNull();
});

it("pide 8 caracteres y no pasa el tope de 72 bytes", () => {
  expect(passwordProblem("1234567")).toMatch(/al menos 8/);
  expect(passwordProblem("paseo en familia")).toBeNull();
  expect(passwordProblem("a".repeat(72))).toBeNull();
  expect(passwordProblem("ñ".repeat(37))).toMatch(/larga/);
});
