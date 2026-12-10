import { addDays, compare, type LocalDate } from "@/shared/domain/local-date";
import { isScheduledOn, type Checkin, type Habit } from "./habit";

export type Streak = { current: number; best: number };

type HabitLike = Pick<Habit, "id" | "days" | "active" | "since">;

const MAX_LOOKBACK = 3650;

function doneSet(checkins: Checkin[], habitId?: string): Set<string> {
  return new Set(checkins.filter((c) => !habitId || c.habitId === habitId).map((c) => `${c.habitId}|${c.date}`));
}

/**
 * Racha de un hábito: días programados seguidos con check.
 * Los días que no tocan no cortan la racha. Hoy, si todavía no está hecho, tampoco.
 */
export function habitStreak(habit: HabitLike, checkins: Checkin[], today: LocalDate): Streak {
  const done = doneSet(checkins, habit.id);
  const isDone = (d: LocalDate) => done.has(`${habit.id}|${d}`);
  return walk(today, habit.since, (d) => (isScheduledOn(habit, d) ? (isDone(d) ? "hit" : "miss") : "skip"));
}

/**
 * Racha del día completo: días en que se cumplió todo lo programado.
 * Los días sin nada programado no cuentan ni cortan.
 */
export function dayStreak(habits: HabitLike[], checkins: Checkin[], today: LocalDate): Streak {
  if (habits.length === 0) return { current: 0, best: 0 };
  const done = doneSet(checkins);
  const since = habits.map((h) => h.since).sort(compare)[0];
  return walk(today, since, (d) => {
    const due = habits.filter((h) => isScheduledOn(h, d));
    if (due.length === 0) return "skip";
    return due.every((h) => done.has(`${h.id}|${d}`)) ? "hit" : "miss";
  });
}

type DayState = "hit" | "miss" | "skip";

function walk(today: LocalDate, since: LocalDate, state: (d: LocalDate) => DayState): Streak {
  // Recorre del día más antiguo a hoy para calcular la mejor racha y la actual.
  let best = 0;
  let run = 0;
  let start = since;
  if (compare(addDays(today, -MAX_LOOKBACK), start) > 0) start = addDays(today, -MAX_LOOKBACK);

  for (let d = start; compare(d, today) <= 0; d = addDays(d, 1)) {
    const s = state(d);
    if (s === "hit") {
      run += 1;
      best = Math.max(best, run);
    } else if (s === "miss") {
      // Hoy pendiente no corta: el día no terminó.
      if (d !== today) run = 0;
    }
  }
  return { current: run, best };
}

/** Hitos de racha que merecen aparecer en el feed. */
export const streakMilestones = [3, 7, 14, 30, 50, 100, 200, 365];

export function reachedMilestone(before: number, after: number): number | null {
  return streakMilestones.find((m) => before < m && after >= m) ?? null;
}
