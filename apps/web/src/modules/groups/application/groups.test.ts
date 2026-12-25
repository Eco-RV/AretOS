import { describe, expect, it } from "vitest";
import { canRemoveMember } from "../domain/group";
import { editGroup, type GroupRepository } from "./groups";

describe("editGroup", () => {
  const draft = { name: " Familia ", kind: "family" as const, color: "#2DD4BF" };

  it("guarda el nombre sin espacios de más", async () => {
    const saved: unknown[] = [];
    const repo = { update: async (id, d) => void saved.push([id, d]) } as Partial<GroupRepository> as GroupRepository;
    expect((await editGroup(repo, "g1", draft)).ok).toBe(true);
    expect((await editGroup(repo, "g1", { ...draft, name: " " })).ok).toBe(false);
    expect(saved).toEqual([["g1", { ...draft, name: "Familia" }]]);
  });

  it("devuelve el error de la base", async () => {
    const repo = { update: async () => { throw new Error("sin conexión"); } } as Partial<GroupRepository> as GroupRepository;
    expect(await editGroup(repo, "g1", draft)).toEqual({ ok: false, error: "sin conexión" });
  });
});

it("solo el dueño saca gente, y no a sí mismo", () => {
  const group = { owner: "ana" };
  expect(canRemoveMember(group, { userId: "beto" }, "ana")).toBe(true);
  expect(canRemoveMember(group, { userId: "ana" }, "ana")).toBe(false);
  expect(canRemoveMember(group, { userId: "caro" }, "beto")).toBe(false);
});
