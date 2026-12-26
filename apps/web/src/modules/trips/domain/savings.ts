import { compare, type LocalDate } from "@/shared/domain/local-date";

/** Meses completos entre dos fechas. */
export function monthsBetween(from: LocalDate, to: LocalDate): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y2, m2, 0)).getUTCDate();
  // Del 31 de enero al 28 de febrero también es un mes.
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < Math.min(d1, lastDay) ? 1 : 0);
}

export type SavingsPlan =
  | { status: "done" }
  | { status: "no-date"; remaining: number }
  | { status: "late"; remaining: number }
  | { status: "monthly"; remaining: number; months: number; perMonth: number };

/** Cuánto guardar por mes. Redondea hacia arriba a ₡100 para que alcance; con menos de un mes, es todo de una vez. */
export function savingsPlan(goal: number, saved: number, today: LocalDate, by: LocalDate | null): SavingsPlan {
  const remaining = goal - saved;
  if (remaining < 1) return { status: "done" };
  if (!by) return { status: "no-date", remaining };
  if (compare(by, today) < 0) return { status: "late", remaining };
  const months = Math.max(1, monthsBetween(today, by));
  return { status: "monthly", remaining, months, perMonth: Math.ceil(remaining / months / 100 - 1e-9) * 100 };
}
