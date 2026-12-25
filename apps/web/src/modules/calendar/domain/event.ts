import { toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";

export type EventVisibility = "private" | "group" | "circle" | "members";

export const eventVisibilityLabels: Record<EventVisibility, string> = {
  private: "Solo yo",
  group: "Un grupo",
  circle: "Todos mis grupos",
  members: "Toda la red",
};

export type RsvpStatus = "going" | "maybe" | "no";

export const rsvpLabels: Record<RsvpStatus, string> = { going: "Voy", maybe: "Tal vez", no: "No voy" };

/** Lo que se ofrece al responder. "Tal vez" sigue siendo válido en los datos, pero no ayuda a cerrar un plan. */
export const rsvpChoices: RsvpStatus[] = ["going", "no"];

export type CalendarEvent = {
  id: string;
  owner: string;
  title: string;
  description: string;
  location: string;
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  visibility: EventVisibility;
  groupId: string | null;
  rsvps: { userId: string; status: RsvpStatus }[];
};

export type EventDraft = Pick<CalendarEvent, "title" | "description" | "location" | "startsAt" | "endsAt" | "allDay" | "visibility" | "groupId">;

export function validateEvent(d: EventDraft): Result<EventDraft> {
  const title = d.title.trim();
  if (!title) return fail("Ponle título al evento");
  if (title.length > 100) return fail("Título muy largo");
  if (Number.isNaN(d.startsAt.getTime())) return fail("Fecha de inicio inválida");
  if (d.endsAt && d.endsAt < d.startsAt) return fail("Termina antes de empezar");
  if (d.visibility === "group" && !d.groupId) return fail("Elegí el grupo");
  return ok({ ...d, title, description: d.description.trim(), location: d.location.trim(), groupId: d.visibility === "group" ? d.groupId : null });
}

/** Eventos que caen en un día local (incluye los de varios días). */
export function eventsOn(events: CalendarEvent[], date: LocalDate, timeZone: string): CalendarEvent[] {
  return events
    .filter((e) => {
      const start = toLocalDate(e.startsAt, timeZone);
      const end = e.endsAt ? toLocalDate(e.endsAt, timeZone) : start;
      return start <= date && date <= end;
    })
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.getTime() - b.startsAt.getTime());
}

export function formatTime(d: Date, timeZone: string): string {
  return d.toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit", timeZone });
}

/** Hora local "HH:mm", como la pide un <input type="time">. */
export function toTimeInput(d: Date, timeZone: string): string {
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
}

/** Instante a partir de fecha y hora locales en la zona del usuario. */
export function zonedInstant(date: LocalDate, time: string, timeZone: string): Date {
  // Se calcula el desfase de la zona en esa fecha y se corrige el instante UTC.
  const guess = new Date(`${date}T${time || "00:00"}:00Z`);
  const asLocal = new Date(guess.toLocaleString("en-US", { timeZone }));
  const asUtc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (asLocal.getTime() - asUtc.getTime()));
}
