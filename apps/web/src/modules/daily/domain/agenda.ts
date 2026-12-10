import type { LocalDate } from "@/shared/domain/local-date";
import { isScheduledOn, type Checkin, type Habit, type HabitKind } from "./habit";

export type AgendaItem = { habit: Habit; done: boolean };

export type Agenda = {
  date: LocalDate;
  items: AgendaItem[];
  done: number;
  total: number;
  complete: boolean;
};

export type DayPart = "morning" | "afternoon" | "evening" | "anytime";

export const dayPartLabels: Record<DayPart, string> = {
  morning: "Mañana",
  afternoon: "Tarde",
  evening: "Noche",
  anytime: "Cuando sea",
};

export function dayPart(timeOfDay: string | null): DayPart {
  if (!timeOfDay) return "anytime";
  const h = Number(timeOfDay.slice(0, 2));
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

const kindOrder: Record<HabitKind, number> = { medication: 0, care: 1, routine: 2, workout: 3 };

/** Lo que toca hoy, ordenado por hora (los medicamentos primero si van a la misma hora). */
export function buildAgenda(habits: Habit[], checkins: Checkin[], date: LocalDate): Agenda {
  const done = new Set(checkins.filter((c) => c.date === date).map((c) => c.habitId));
  const items = habits
    .filter((h) => isScheduledOn(h, date))
    .sort(
      (a, b) =>
        (a.timeOfDay ?? "99").localeCompare(b.timeOfDay ?? "99") ||
        kindOrder[a.kind] - kindOrder[b.kind] ||
        a.position - b.position ||
        a.title.localeCompare(b.title),
    )
    .map((habit) => ({ habit, done: done.has(habit.id) }));
  const doneCount = items.filter((i) => i.done).length;
  return { date, items, done: doneCount, total: items.length, complete: items.length > 0 && doneCount === items.length };
}

export function greeting(hour: number): string {
  if (hour < 5) return "Buenas noches";
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}
