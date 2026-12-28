import { describe, expect, it } from "vitest";
import { localDate } from "@/shared/domain/local-date";
import { contributors, givenBy, validateEntry, type Entry, type EntryDraft } from "./fund";

const today = localDate("2027-01-15");
const draft: EntryDraft = { kind: "in", member: "ana", amount: 25000, on: "2027-01-15", note: "" };
const entry = (e: Partial<Entry>): Entry => ({ id: "1", kind: "in", member: "ana", amount: 1000, on: today, note: "", voided: null, ...e });

describe("anotar un movimiento", () => {
  it("un aporte lleva persona, monto entero y fecha que ya pasó", () => {
    expect(validateEntry(draft, today).ok).toBe(true);
    for (const bad of [{ member: null }, { amount: null }, { amount: 0 }, { amount: 10.5 }, { on: "2027-01-16" }, { on: "ayer" }]) {
      expect(validateEntry({ ...draft, ...bad }, today).ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it("un gasto dice en qué se fue y no es de nadie", () => {
    expect(validateEntry({ ...draft, kind: "out" }, today)).toMatchObject({ ok: false });
    expect(validateEntry({ ...draft, kind: "out", note: " Reserva " }, today)).toMatchObject({ ok: true, value: { member: null, note: "Reserva" } });
  });
});

it("lo aportado descuenta lo devuelto y lo anulado", () => {
  const entries = [entry({ amount: 5000 }), entry({ amount: 900, voided: "Era de Beto" }), entry({ kind: "refund", amount: 2000 }), entry({ member: "beto" })];
  expect(givenBy(entries, "ana")).toBe(3000);
  expect(contributors(["ana", "caro"], [...entries, entry({ member: "dani", voided: "x" })])).toEqual([
    { userId: "ana", given: 3000 },
    { userId: "caro", given: 0 },
    { userId: "beto", given: 1000 },
  ]);
});
