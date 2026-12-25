import { describe, expect, it } from "vitest";
import { accentPresets } from "@/modules/profile/domain/profile";
import { contrast, inkOn } from "./color";

describe("inkOn", () => {
  it("usa letra oscura sobre los colores del perfil", () => {
    for (const c of accentPresets) expect(inkOn(c)).toBe("#171717");
  });

  it("cambia a letra clara sobre un color oscuro", () => {
    expect(inkOn("#1E1B4B")).toBe("#ffffff");
  });

  it("cumple AA (4,5:1) con los colores del perfil y nunca baja de 4,2:1", () => {
    const steps = ["00", "33", "66", "99", "CC", "FF"];
    const worst = Math.min(...steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => contrast(`#${r}${g}${b}`, inkOn(`#${r}${g}${b}`))))));
    expect(worst).toBeGreaterThanOrEqual(4.2);
    for (const c of accentPresets) expect(contrast(c, inkOn(c))).toBeGreaterThanOrEqual(4.5);
  });
});
