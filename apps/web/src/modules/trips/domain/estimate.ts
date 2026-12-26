import type { LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";
import { cleanLink } from "@/shared/domain/link";

export type Currency = "CRC" | "USD";
export type CostCategory = "flights" | "lodging" | "food" | "transport" | "extras";
/** person: cada quien paga ese monto. shared: se divide entre todos. */
export type CostSplit = "person" | "shared";

export type CostDraft = {
  category: CostCategory;
  label: string;
  amount: number;
  currency: Currency;
  split: CostSplit;
  link: string;
  pricedOn: LocalDate;
};
export type Cost = CostDraft & { id: string; author: string };

export const costCategories: { value: CostCategory; label: string }[] = [
  { value: "flights", label: "Vuelos" },
  { value: "lodging", label: "Estadía" },
  { value: "food", label: "Comida" },
  { value: "transport", label: "Transporte" },
  { value: "extras", label: "Extras" },
];

type Basis = { people: number; usdRate: number | null };

/** Lo que le toca a cada persona de un gasto, en colones. Null si está en dólares y falta el tipo de cambio. */
export function costPerPerson(cost: Pick<Cost, "amount" | "currency" | "split">, { people, usdRate }: Basis): number | null {
  const rate = cost.currency === "USD" ? usdRate : 1;
  return rate === null ? null : (cost.amount * rate) / (cost.split === "shared" ? people : 1);
}

export type Estimate = { status: "empty" } | { status: "missing-rate" } | { status: "ready"; perPerson: number };

/** Cuánto necesita cada quien, en colones. La base repite esta cuenta en trip_quota(). */
export function estimate(costs: Pick<Cost, "amount" | "currency" | "split">[], basis: Basis): Estimate {
  if (costs.length === 0) return { status: "empty" };
  let perPerson = 0;
  for (const cost of costs) {
    const share = costPerPerson(cost, basis);
    if (share === null) return { status: "missing-rate" };
    perPerson += share;
  }
  return { status: "ready", perPerson };
}

export function validateCost(d: CostDraft): Result<CostDraft> {
  const label = d.label.trim();
  if (!label) return fail("Decí qué es el gasto");
  if (!(d.amount > 0)) return fail("Anotá el monto");
  if (d.amount >= 1e10) return fail("Ese monto es demasiado grande");
  const link = cleanLink(d.link);
  if (!link.ok) return link;
  return ok({ ...d, label, link: link.value });
}
