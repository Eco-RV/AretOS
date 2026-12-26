import type { CostDraft } from "./estimate";

type Case = { name: string; people: number; usdRate: number | null; costs: Pick<CostDraft, "amount" | "currency" | "split">[]; perPerson: number | null };

/** Los comparten las pruebas de la pantalla y las de la base: las dos hacen la misma cuenta. */
export const estimateCases: Case[] = [
  { name: "sin gastos", people: 4, usdRate: 500, costs: [], perPerson: null },
  {
    name: "hotel todo incluido",
    people: 4,
    usdRate: null,
    costs: [
      { amount: 280000, currency: "CRC", split: "person" },
      { amount: 80000, currency: "CRC", split: "shared" },
    ],
    perPerson: 300000,
  },
  {
    name: "Islandia, en dólares y colones",
    people: 3,
    usdRate: 510.5,
    costs: [
      { amount: 1100, currency: "USD", split: "person" },
      { amount: 1500, currency: "USD", split: "shared" },
      { amount: 45000, currency: "CRC", split: "person" },
    ],
    perPerson: 1600 * 510.5 + 45000,
  },
  { name: "en dólares sin tipo de cambio", people: 2, usdRate: null, costs: [{ amount: 100, currency: "USD", split: "person" }], perPerson: null },
];
