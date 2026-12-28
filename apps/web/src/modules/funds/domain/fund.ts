import { compare, isLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";

/** Ahorro común de un grupo, todavía sin paseo. Aret solo lleva la cuenta de quien guarda la plata. */
export type Fund = { id: string; groupId: string; custodian: string };

/** Lo que ve todo el grupo, en colones. */
export type FundTotals = { contributed: number; spent: number };

/** in: aporte · refund: devolución a quien aportó · out: gasto del fondo */
export type EntryKind = "in" | "refund" | "out";

export type Entry = {
  id: string;
  kind: EntryKind;
  member: string | null;
  amount: number;
  on: LocalDate;
  note: string;
  /** Motivo, si se anuló. Un movimiento no se edita ni se borra. */
  voided: string | null;
};

export type EntryDraft = { kind: EntryKind; member: string | null; amount: number | null; on: string; note: string };

/** Mismas reglas que add_fund_entry(); la base además cuida que alcance la plata. */
export function validateEntry(d: EntryDraft, today: LocalDate): Result<Omit<Entry, "id" | "voided">> {
  const note = d.note.trim();
  if (d.kind !== "out" && !d.member) return fail("Elegí a la persona");
  if (d.amount === null || !Number.isInteger(d.amount) || d.amount < 1 || d.amount > 999_999_999) return fail("Revisá el monto: va en colones, sin decimales");
  if (!isLocalDate(d.on)) return fail("Revisá la fecha");
  if (compare(d.on, today) > 0) return fail("La fecha no puede ser futura");
  if (d.kind === "out" && !note) return fail("Escribí en qué se gastó");
  if (note.length > 200) return fail("La nota es muy larga");
  return ok({ kind: d.kind, member: d.kind === "out" ? null : d.member, amount: d.amount, on: d.on, note });
}

/** Lo que lleva aportado alguien, sin lo devuelto ni lo anulado. */
export function givenBy(entries: Entry[], member: string): number {
  return entries.filter((e) => e.member === member && e.voided === null).reduce((sum, e) => sum + (e.kind === "in" ? e.amount : -e.amount), 0);
}

/** Todo el grupo, más quien aportó y ya salió: su plata sigue contando. */
export function contributors(members: string[], entries: Entry[]): { userId: string; given: number }[] {
  const ids = new Set([...members, ...entries.flatMap((e) => (e.member ? [e.member] : []))]);
  return [...ids].map((userId) => ({ userId, given: givenBy(entries, userId) })).filter((c) => c.given > 0 || members.includes(c.userId));
}
