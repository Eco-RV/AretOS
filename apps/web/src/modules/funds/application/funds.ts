import type { LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateEntry, type Entry, type EntryDraft, type Fund, type FundTotals } from "../domain/fund";

export type FundRepository = {
  /** Los fondos de mis grupos. */
  mine(): Promise<Fund[]>;
  byGroup(groupId: string): Promise<Fund | null>;
  /** Lo abre el dueño del grupo, que pasa a guardar la plata. */
  open(groupId: string): Promise<void>;
  totals(fundId: string): Promise<FundTotals>;
  /** Mis aportes y las salidas; quien guarda la plata recibe todo. Lo decide la base. */
  entries(fundId: string): Promise<Entry[]>;
  add(fundId: string, e: Omit<Entry, "id" | "voided">): Promise<void>;
  void(entryId: string, reason: string): Promise<void>;
};

export async function addEntry(repo: FundRepository, fundId: string, d: EntryDraft, today: LocalDate): Promise<Result<null>> {
  const v = validateEntry(d, today);
  if (!v.ok) return v;
  try {
    await repo.add(fundId, v.value);
    return ok(null);
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function voidEntry(repo: FundRepository, entryId: string, reason: string): Promise<Result<null>> {
  const clean = reason.trim();
  if (!clean) return fail("Escribí por qué se anula");
  try {
    await repo.void(entryId, clean);
    return ok(null);
  } catch (e) {
    return fail((e as Error).message);
  }
}
