import { addDays, compare, daysBetween, type LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";

export type TripAnswer = "going" | "no";

export type TripDraft = {
  groupId: string;
  destination: string;
  description: string;
  startsOn: LocalDate | null;
  endsOn: LocalDate | null;
  /** Hasta cuándo ahorrar. Null: hasta que empieza. */
  saveBy: LocalDate | null;
  /** Entre cuántos se divide lo compartido. */
  people: number;
  /** Colones por dólar. */
  usdRate: number | null;
};
export type Trip = TripDraft & { id: string; owner: string; members: { userId: string; status: TripAnswer }[] };

export function validateTrip(d: TripDraft): Result<TripDraft> {
  const destination = d.destination.trim();
  if (!destination) return fail("¿A dónde van?");
  if (!d.groupId) return fail("Elegí con qué grupo");
  if (d.endsOn && !d.startsOn) return fail("Falta la fecha de salida");
  if (d.startsOn && d.endsOn && compare(d.endsOn, d.startsOn) < 0) return fail("El regreso queda antes de la salida");
  if (d.startsOn && d.endsOn && daysBetween(d.startsOn, d.endsOn) >= 60) return fail("Un paseo puede durar hasta 60 días");
  if (d.saveBy && d.startsOn && compare(d.saveBy, d.startsOn) > 0) return fail("La fecha para ahorrar queda después de la salida");
  if (!Number.isInteger(d.people) || d.people < 1 || d.people > 50) return fail("Las personas van de 1 a 50");
  if (d.usdRate !== null && !(d.usdRate > 0 && d.usdRate < 1e8)) return fail("Revisá el tipo de cambio");
  return ok({ ...d, destination, description: d.description.trim() });
}

export const answerTo = (t: Trip, userId: string): TripAnswer | null => t.members.find((m) => m.userId === userId)?.status ?? null;

/** Quiénes van, con quien lo propuso de primero. */
export function goingOn(t: Trip): string[] {
  const going = t.members.filter((m) => m.status === "going").map((m) => m.userId);
  return going.includes(t.owner) ? [t.owner, ...going.filter((id) => id !== t.owner)] : going;
}

const lastDay = (t: Trip) => t.endsOn ?? t.startsOn;

export type TripPhase = "planning" | "ongoing" | "past";

/** Sin fecha, sigue en planes. */
export function phaseOf(t: Trip, today: LocalDate): TripPhase {
  if (!t.startsOn || compare(today, t.startsOn) < 0) return "planning";
  return compare(lastDay(t)!, today) < 0 ? "past" : "ongoing";
}

/** Los que faltan, del más cercano al más lejano y al final los que no tienen fecha; después los pasados, del más reciente. */
export function sortTrips(trips: Trip[], today: LocalDate): { upcoming: Trip[]; past: Trip[] } {
  const far = "9999-12-31";
  return {
    upcoming: trips.filter((t) => phaseOf(t, today) !== "past").sort((a, b) => (a.startsOn ?? far).localeCompare(b.startsOn ?? far)),
    past: trips.filter((t) => phaseOf(t, today) === "past").sort((a, b) => lastDay(b)!.localeCompare(lastDay(a)!)),
  };
}

/** El paseo de la portada: el más cercano al que no dije que no. */
export function nextTrip(trips: Trip[], me: string, today: LocalDate): Trip | null {
  return sortTrips(trips, today).upcoming.find((t) => answerTo(t, me) !== "no") ?? null;
}

export function countdown(t: Trip, today: LocalDate): string {
  if (!t.startsOn) return "Todavía sin fecha";
  const phase = phaseOf(t, today);
  if (phase === "past") return "Ya fueron";
  if (phase === "ongoing") return today === t.startsOn ? "Es hoy" : "Están de paseo";
  const days = daysBetween(today, t.startsOn);
  return days === 1 ? "Es mañana" : `Faltan ${days} días`;
}

export function duration(t: Pick<Trip, "startsOn" | "endsOn">): string {
  if (!t.startsOn) return "";
  const days = t.endsOn ? daysBetween(t.startsOn, t.endsOn) + 1 : 1;
  return days === 1 ? "1 día" : `${days} días`;
}

const format = (d: LocalDate, options: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-CR", { ...options, timeZone: "UTC" });

/** "14 de marzo de 2027" */
export const longDate = (d: LocalDate) => format(d, { day: "numeric", month: "long", year: "numeric" });

export function dayTitle(d: LocalDate): string {
  const text = format(d, { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Regreso sugerido al elegir la salida: conserva la duración si ya había una. */
export function shiftEnd(d: Pick<TripDraft, "startsOn" | "endsOn">, startsOn: LocalDate | null): LocalDate | null {
  if (!startsOn || !d.endsOn) return null;
  return d.startsOn ? addDays(startsOn, daysBetween(d.startsOn, d.endsOn)) : d.endsOn;
}

export const tripLink = (origin: string, id: string) => `${origin}/paseos/${id}`;

/** Igual que en los planes, el mensaje no lleva destino ni fechas. */
export const tripWhatsapp = (origin: string, id: string) => `https://wa.me/?text=${encodeURIComponent(`Te paso un paseo en Aret: ${tripLink(origin, id)}`)}`;
