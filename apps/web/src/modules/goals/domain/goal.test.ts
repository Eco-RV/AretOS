import { describe, expect, it } from "vitest";
import { progress, readyToComplete, validateGoal } from "./goal";

const steps = (...done: boolean[]) => done.map((d, i) => ({ id: `${i}`, title: `${i}`, done: d, position: i }));

describe("progress", () => {
  it("calcula el avance por pasos", () => {
    expect(progress({ status: "active", steps: steps(true, false, false, true) })).toBe(0.5);
  });
  it("una meta cumplida está al 100 %", () => {
    expect(progress({ status: "done", steps: steps(false) })).toBe(1);
  });
  it("sin pasos es 0", () => {
    expect(progress({ status: "active", steps: [] })).toBe(0);
  });
});

describe("readyToComplete", () => {
  it("solo cuando todos los pasos están hechos", () => {
    expect(readyToComplete({ status: "active", steps: steps(true, true) })).toBe(true);
    expect(readyToComplete({ status: "active", steps: steps(true, false) })).toBe(false);
    expect(readyToComplete({ status: "done", steps: steps(true) })).toBe(false);
  });
});

describe("validateGoal", () => {
  it("exige nombre", () => {
    expect(validateGoal({ title: " ", description: "", category: "personal", horizon: "year", targetDate: null, visibility: "private" }).ok).toBe(false);
  });
});
