import type { LocalDate } from "@/shared/domain/local-date";
import { fail, type Result } from "@/shared/domain/visibility";
import { validateCost, type Cost, type CostDraft } from "../domain/estimate";
import { validateIdea, type Idea, type IdeaDraft } from "../domain/itinerary";
import { validateTrip, type Trip, type TripAnswer, type TripDraft } from "../domain/trip";

export type TripRepository = {
  mine(): Promise<Trip[]>;
  /** Null si no existe o no lo puedo ver. */
  byId(id: string): Promise<Trip | null>;
  create(d: TripDraft): Promise<string>;
  /** El grupo no cambia. */
  update(id: string, d: TripDraft): Promise<void>;
  remove(id: string): Promise<void>;
  answer(id: string, userId: string, status: TripAnswer): Promise<void>;

  costs(tripId: string): Promise<Cost[]>;
  addCost(tripId: string, d: CostDraft): Promise<void>;
  updateCost(id: string, d: CostDraft): Promise<void>;
  removeCost(id: string): Promise<void>;

  /** Lo que llevo yo. No hay forma de pedir lo de otra persona. */
  mySavings(tripId: string): Promise<number>;
  saveSavings(tripId: string, userId: string, saved: number): Promise<void>;
  /** De 10 en 10, una vez al día. Null si ahorran menos de 3. */
  groupProgress(tripId: string): Promise<number | null>;

  ideas(tripId: string): Promise<Idea[]>;
  addIdea(tripId: string, d: IdeaDraft): Promise<void>;
  removeIdea(id: string): Promise<void>;
  vote(ideaId: string, userId: string, on: boolean): Promise<void>;
  planIdea(id: string, day: LocalDate): Promise<void>;
  proposeAgain(id: string): Promise<void>;
  discardIdea(id: string, reason: string): Promise<void>;
  orderIdeas(tripId: string, ids: string[]): Promise<void>;
};

async function guarded<T, R>(v: Result<T>, run: (value: T) => Promise<R>): Promise<Result<R>> {
  if (!v.ok) return v;
  try {
    return { ok: true, value: await run(v.value) };
  } catch (e) {
    return fail((e as Error).message);
  }
}

/** Devuelve el id. */
export function saveTrip(repo: TripRepository, d: TripDraft, existing: Pick<Trip, "id"> | null): Promise<Result<string>> {
  return guarded(validateTrip(d), async (v) => {
    if (!existing) return repo.create(v);
    await repo.update(existing.id, v);
    return existing.id;
  });
}

export function saveCost(repo: TripRepository, tripId: string, d: CostDraft, existing: Pick<Cost, "id"> | null): Promise<Result<void>> {
  return guarded(validateCost(d), (v) => (existing ? repo.updateCost(existing.id, v) : repo.addCost(tripId, v)));
}

export function addIdea(repo: TripRepository, tripId: string, d: IdeaDraft): Promise<Result<void>> {
  return guarded(validateIdea(d), (v) => repo.addIdea(tripId, v));
}
