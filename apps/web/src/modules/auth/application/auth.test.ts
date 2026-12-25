import { describe, expect, it } from "vitest";
import { safeNext, signInPath } from "./auth";

describe("volver a donde iba después de entrar", () => {
  it("conserva los parámetros: el enlace de un grupo no pierde el código", () => {
    const url = new URL(signInPath("/grupos", "?unirme=ABC123&x=1"), "https://aret.test");
    expect(safeNext(url.searchParams.get("siguiente"))).toBe("/grupos?unirme=ABC123&x=1");
  });

  it.each([null, "", "grupos", "https://otro.test", "//otro.test", "/\\otro.test", "/\t/otro.test"])("%j va al inicio", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});
