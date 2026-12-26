import type { Currency } from "./estimate";

const symbol: Record<Currency, string> = { CRC: "₡", USD: "$" };

/** ₡300.000 o $1.200,50. Los colones van sin decimales. */
export function money(amount: number, currency: Currency = "CRC"): string {
  const whole = currency === "CRC" || Number.isInteger(amount);
  const text = amount.toLocaleString("de-DE", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  return symbol[currency] + text;
}

/** Lee "300.000", "300,000", "300 000" o "1.200,50". Uno o dos dígitos tras el último signo son decimales. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[₡$\s]/g, "");
  if (!/^\d[\d.,]*$/.test(clean)) return null;
  const [, whole, decimals = ""] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(clean)!;
  const value = Number(`${whole.replace(/[.,]/g, "")}.${decimals || 0}`);
  return Number.isFinite(value) ? value : null;
}
