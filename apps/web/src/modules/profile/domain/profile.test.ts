import { describe, expect, it } from "vitest";
import { profileLink, validateProfile, type ProfileDraft } from "./profile";

const draft: ProfileDraft = { handle: "ana", displayName: " Ana ", bio: "", accent: "#2DD4BF", banner: "trail", headline: "", skills: [], openToWork: false, links: {} };

describe("perfil", () => {
  it("pide el nombre", () => {
    expect(validateProfile(draft)).toMatchObject({ ok: true, value: { displayName: "Ana" } });
    expect(validateProfile({ ...draft, displayName: " " })).toEqual({ ok: false, error: "Poné tu nombre" });
  });

  it.each([
    ["instagram", "@ana.perez", "https://instagram.com/ana.perez"],
    ["linkedin", "ana-perez", "https://linkedin.com/in/ana-perez"],
    ["github", "github.com/ana", "https://github.com/ana"],
    ["web", "ana.test", "https://ana.test/"],
    ["x", "", ""],
  ])("%s: %j", (key, value, link) => expect(profileLink(key, value)).toEqual({ ok: true, value: link }));

  it("un enlace que no es web no se guarda, y los vacíos se quitan", () => {
    expect(validateProfile({ ...draft, links: { web: "javascript:alert(1)" } })).toEqual({ ok: false, error: "Revisá el enlace de Sitio web" });
    expect(validateProfile({ ...draft, links: { x: " ", github: "ana" } })).toMatchObject({ value: { links: { github: "https://github.com/ana" } } });
  });
});
