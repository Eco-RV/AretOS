// Fecha local "AAAA-MM-DD" en la zona horaria del usuario.
// Las rachas y los check-ins trabajan con esta fecha, nunca con el día UTC.

export type LocalDate = string & { readonly __brand: "LocalDate" };

const RE = /^\d{4}-\d{2}-\d{2}$/;

export function isLocalDate(value: string): value is LocalDate {
  if (!RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function localDate(value: string): LocalDate {
  if (!isLocalDate(value)) throw new Error(`Fecha inválida: ${value}`);
  return value;
}

/** Fecha local de un instante en una zona IANA (p. ej. America/Costa_Rica). */
export function toLocalDate(instant: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return localDate(`${get("year")}-${get("month")}-${get("day")}`);
}

function toUtc(d: LocalDate): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function fromUtc(dt: Date): LocalDate {
  return dt.toISOString().slice(0, 10) as LocalDate;
}

export function addDays(d: LocalDate, n: number): LocalDate {
  const dt = toUtc(d);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUtc(dt);
}

/** 0 = domingo … 6 = sábado. */
export function weekday(d: LocalDate): number {
  return toUtc(d).getUTCDay();
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

export function compare(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Primer día del mes de `d`. */
export function startOfMonth(d: LocalDate): LocalDate {
  return localDate(`${d.slice(0, 7)}-01`);
}

export function addMonths(d: LocalDate, n: number): LocalDate {
  const dt = toUtc(startOfMonth(d));
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return fromUtc(dt);
}

/** Cuadrícula de semanas (domingo a sábado) que cubre el mes de `d`. */
export function monthGrid(d: LocalDate): LocalDate[][] {
  const first = startOfMonth(d);
  const start = addDays(first, -weekday(first));
  const month = first.slice(0, 7);
  const weeks: LocalDate[][] = [];
  let cursor = start;
  do {
    const week: LocalDate[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  } while (cursor.slice(0, 7) === month);
  return weeks;
}
