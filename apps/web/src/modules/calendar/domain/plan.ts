import { addDays, compare, toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { zonedInstant, type CalendarEvent, type RsvpStatus } from "./event";

// Un plan es un evento que alguien más puede ver. Los privados se quedan en el calendario.
export function isPlan(e: CalendarEvent): boolean {
  return e.visibility !== "private";
}

/** Sin hora de fin, el plan sigue vigente hasta que termina su día local. */
export function isOver(e: CalendarEvent, now: Date, timeZone: string): boolean {
  if (e.endsAt) return e.endsAt < now;
  return compare(toLocalDate(e.startsAt, timeZone), toLocalDate(now, timeZone)) < 0;
}

/** Respuesta de alguien. Quien organiza va, salvo que diga lo contrario. */
export function answerOf(e: CalendarEvent, userId: string): RsvpStatus | null {
  return e.rsvps.find((r) => r.userId === userId)?.status ?? (e.owner === userId ? "going" : null);
}

/** Quiénes van, con quien organiza de primero. */
export function goingTo(e: CalendarEvent): string[] {
  const others = e.rsvps.filter((r) => r.status === "going" && r.userId !== e.owner).map((r) => r.userId);
  return answerOf(e, e.owner) === "going" ? [e.owner, ...others] : others;
}

const byStart = (a: CalendarEvent, b: CalendarEvent) => a.startsAt.getTime() - b.startsAt.getTime();

export type Lineup = { going: string[]; moreGoing: number; pending: string[]; morePending: number };

/** Quién va y quién falta por responder, en `max` lugares. Si no caben todos, yo sigo a la vista. "Tal vez" cuenta como pendiente. */
export function lineup(e: CalendarEvent, me: string, members: string[], max: number): Lineup {
  return arrange(goingTo(e), members.filter((id) => !["going", "no"].includes(answerOf(e, id) ?? "")), me, max);
}

/** Reparte a quienes van y a quienes faltan en `max` lugares. */
export function arrange(all: string[], waiting: string[], me: string, max: number): Lineup {
  let going = all;
  if (all.length > max) {
    going = all.slice(0, max - 1);
    if (all.includes(me) && !going.includes(me)) going = [...going.slice(0, -1), me];
  }
  const pending = waiting.slice(0, Math.max(0, max - all.length));
  return { going, moreGoing: all.length - going.length, pending, morePending: waiting.length - pending.length };
}

export function upcomingPlans(events: CalendarEvent[], now: Date, timeZone: string): CalendarEvent[] {
  return events.filter((e) => isPlan(e) && !isOver(e, now, timeZone)).sort(byStart);
}

/** El plan de la portada: el más cercano al que no dije que no. */
export function nextPlan(events: CalendarEvent[], me: string, now: Date, timeZone: string): CalendarEvent | null {
  return upcomingPlans(events, now, timeZone).find((e) => answerOf(e, me) !== "no") ?? null;
}

export function dayLabel(date: LocalDate, today: LocalDate): string {
  if (date === today) return "Hoy";
  if (date === addDays(today, 1)) return "Mañana";
  const text = new Date(`${date}T12:00:00Z`).toLocaleDateString("es-CR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const part = (date: LocalDate, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString("es-CR", { ...options, timeZone: "UTC" });

export const monthLabel = (date: LocalDate) => part(date, { month: "short" }).replace(".", "");

export function weekdayLabel(date: LocalDate): string {
  const text = part(date, { weekday: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Inicio y fin a partir del formulario. Si termina "antes" de empezar, es pasada la medianoche. */
export function planTimes(day: LocalDate, start: string, end: string, allDay: boolean, timeZone: string): { startsAt: Date; endsAt: Date | null } {
  if (allDay) return { startsAt: zonedInstant(day, "00:00", timeZone), endsAt: null };
  const startsAt = zonedInstant(day, start, timeZone);
  return { startsAt, endsAt: end ? zonedInstant(end <= start ? addDays(day, 1) : day, end, timeZone) : null };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isPlanId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function planLink(origin: string, id: string): string {
  return `${origin}/planes/${id}`;
}

/** El mensaje no lleva título, fecha ni lugar: eso se ve en Aret, con acceso. */
export function whatsappLink(origin: string, id: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Te paso un plan en Aret: ${planLink(origin, id)}`)}`;
}
