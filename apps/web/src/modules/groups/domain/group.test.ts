import { expect, it } from "vitest";
import { inviteInPath, safeNext, signInPath } from "@/modules/auth/application/auth";
import { joinLink } from "./group";

it("el enlace conserva código y destino al pasar por el ingreso", () => {
  const link = new URL(joinLink("https://aret.test", "ABC123DEF456", "/paseos/1"));
  const next = safeNext(new URL(signInPath(link.pathname, link.search), link).searchParams.get("siguiente"));
  expect(inviteInPath(next)).toBe("ABC123DEF456");
  expect(new URL(next, link).searchParams.get("ir")).toBe("/paseos/1");
});

it("a Grupos no lleva destino", () => {
  expect(joinLink("https://aret.test", "ABC123")).toBe("https://aret.test/unirme/ABC123");
});
