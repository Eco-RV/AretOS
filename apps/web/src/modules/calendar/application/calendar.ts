import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateEvent, type CalendarEvent, type EventDraft, type RsvpStatus } from "../domain/event";

export type EventRepository = {
  between(from: Date, to: Date): Promise<CalendarEvent[]>;
  /** Lo compartido que empieza desde `since` o que sigue abierto en ese momento. */
  sharedSince(since: Date): Promise<CalendarEvent[]>;
  /** null si no existe o si no tengo acceso: no se distinguen. */
  byId(id: string): Promise<CalendarEvent | null>;
  create(d: EventDraft): Promise<string>;
  update(id: string, d: EventDraft): Promise<void>;
  remove(id: string): Promise<void>;
  rsvp(eventId: string, status: RsvpStatus | null): Promise<void>;
};

export async function saveEvent(repo: EventRepository, d: EventDraft, existing: CalendarEvent | null): Promise<Result<string>> {
  const v = validateEvent(d);
  if (!v.ok) return v;
  try {
    if (!existing) return ok(await repo.create(v.value));
    await repo.update(existing.id, v.value);
    return ok(existing.id);
  } catch (e) {
    return fail((e as Error).message);
  }
}
