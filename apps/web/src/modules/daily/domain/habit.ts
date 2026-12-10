import type { LocalDate } from "@/shared/domain/local-date";
import { weekday } from "@/shared/domain/local-date";
import { fail, ok, type Result, type Visibility } from "@/shared/domain/visibility";

export type HabitKind = "routine" | "medication" | "care" | "workout";

export const habitKinds: { value: HabitKind; label: string; icon: string }[] = [
  { value: "routine", label: "Rutina", icon: "☀️" },
  { value: "medication", label: "Medicamento", icon: "💊" },
  { value: "care", label: "Cuidado personal", icon: "🧴" },
  { value: "workout", label: "Movimiento", icon: "🏃" },
];

export type Habit = {
  id: string;
  owner: string;
  title: string;
  kind: HabitKind;
  icon: string;
  /** 0 = domingo … 6 = sábado. */
  days: number[];
  /** "HH:MM" o null si es en cualquier momento del día. */
  timeOfDay: string | null;
  dose: string;
  notes: string;
  visibility: Visibility;
  position: number;
  active: boolean;
  /** Fecha local en que se creó: antes de eso no cuenta para rachas. */
  since: LocalDate;
};

export type Checkin = {
  id: string;
  habitId: string;
  date: LocalDate;
};

export type HabitDraft = Pick<Habit, "title" | "kind" | "icon" | "days" | "timeOfDay" | "dose" | "notes" | "visibility">;

export const weekdayShort = ["D", "L", "K", "M", "J", "V", "S"];

export function isScheduledOn(habit: Pick<Habit, "days" | "active" | "since">, date: LocalDate): boolean {
  return habit.active && date >= habit.since && habit.days.includes(weekday(date));
}

/** Reglas de negocio de un hábito nuevo o editado. */
export function validateHabit(draft: HabitDraft): Result<HabitDraft> {
  const title = draft.title.trim();
  if (!title) return fail("Ponle un nombre");
  if (title.length > 80) return fail("El nombre es muy largo (máx. 80)");
  const days = [...new Set(draft.days)].filter((d) => d >= 0 && d <= 6).sort();
  if (days.length === 0) return fail("Elegí al menos un día");
  if (draft.timeOfDay && !/^\d{2}:\d{2}$/.test(draft.timeOfDay)) return fail("Hora inválida");
  // La salud no se comparte: un medicamento siempre es privado.
  const visibility: Visibility = draft.kind === "medication" ? "private" : draft.visibility;
  return ok({ ...draft, title, days, visibility, dose: draft.dose.trim(), notes: draft.notes.trim() });
}

export function defaultIcon(kind: HabitKind): string {
  return habitKinds.find((k) => k.value === kind)?.icon ?? "✨";
}
