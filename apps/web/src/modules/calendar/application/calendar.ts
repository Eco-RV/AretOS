import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateEvent, type CalendarEvent, type EventDraft, type RsvpStatus } from "../domain/event";

export type EventRepository = {
  between(from: Date, to: Date): Promise<CalendarEvent[]>;
  create(d: EventDraft): Promise<void>;
  update(id: string, d: EventDraft): Promise<void>;
  remove(id: string): Promise<void>;
  rsvp(eventId: string, status: RsvpStatus | null): Promise<void>;
};

export async function saveEvent(repo: EventRepository, d: EventDraft, existing: CalendarEvent | null): Promise<Result<void>> {
  const v = validateEvent(d);
  if (!v.ok) return v;
  try {
    if (existing) await repo.update(existing.id, v.value);
    else await repo.create(v.value);
    return ok(undefined);
  } catch (e) {
    return fail((e as Error).message);
  }
}
