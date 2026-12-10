import { addDays, toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";
import { buildAgenda, type Agenda } from "../domain/agenda";
import { validateHabit, type Checkin, type Habit, type HabitDraft } from "../domain/habit";
import { dayStreak, habitStreak, reachedMilestone, type Streak } from "../domain/streaks";

// Puertos: la infraestructura los implementa (Supabase, memoria para tests…).
export type HabitRepository = {
  listByOwner(owner: string): Promise<Habit[]>;
  checkinsBetween(owner: string, from: LocalDate, to: LocalDate): Promise<Checkin[]>;
  create(draft: HabitDraft, position: number): Promise<Habit>;
  update(id: string, draft: HabitDraft): Promise<void>;
  setActive(id: string, active: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  check(habitId: string, date: LocalDate): Promise<void>;
  uncheck(habitId: string, date: LocalDate): Promise<void>;
};

export type ActivityPublisher = {
  publish(kind: "day_complete" | "streak", body: string, payload: Record<string, unknown>): Promise<void>;
};

export type TodaySnapshot = {
  today: LocalDate;
  agenda: Agenda;
  habits: Habit[];
  checkins: Checkin[];
  day: Streak;
  perHabit: Map<string, Streak>;
};

/** Cuánto historial se trae para calcular rachas. */
const HISTORY_DAYS = 400;

export async function getToday(repo: HabitRepository, owner: string, now: Date, timeZone: string): Promise<TodaySnapshot> {
  const today = toLocalDate(now, timeZone);
  const [habits, checkins] = await Promise.all([
    repo.listByOwner(owner),
    repo.checkinsBetween(owner, addDays(today, -HISTORY_DAYS), today),
  ]);
  return snapshot(today, habits, checkins);
}

export function snapshot(today: LocalDate, habits: Habit[], checkins: Checkin[]): TodaySnapshot {
  const active = habits.filter((h) => h.active);
  return {
    today,
    habits,
    checkins,
    agenda: buildAgenda(active, checkins, today),
    day: dayStreak(active, checkins, today),
    perHabit: new Map(active.map((h) => [h.id, habitStreak(h, checkins, today)])),
  };
}

/**
 * Marca o desmarca un hábito de hoy. Si con eso se completa el día o se cruza
 * un hito de racha, lo publica en el feed (nunca publica medicamentos por nombre).
 */
export async function toggleCheckin(
  deps: { repo: HabitRepository; activity: ActivityPublisher },
  before: TodaySnapshot,
  habit: Habit,
): Promise<TodaySnapshot> {
  const { today } = before;
  const wasDone = before.agenda.items.some((i) => i.habit.id === habit.id && i.done);

  if (wasDone) await deps.repo.uncheck(habit.id, today);
  else await deps.repo.check(habit.id, today);

  const checkins = wasDone
    ? before.checkins.filter((c) => !(c.habitId === habit.id && c.date === today))
    : [...before.checkins, { id: `local-${habit.id}-${today}`, habitId: habit.id, date: today }];
  const after = snapshot(today, before.habits, checkins);

  if (!wasDone) {
    try {
      if (after.agenda.complete && !before.agenda.complete) {
        await deps.activity.publish("day_complete", "Completó su día", { date: today, total: after.agenda.total, streak: after.day.current });
      }
      const milestone = reachedMilestone(before.day.current, after.day.current);
      if (milestone) {
        await deps.activity.publish("streak", `${milestone} días seguidos`, { days: milestone });
      }
    } catch {
      // El feed es secundario: si falla, el check-in ya quedó guardado.
    }
  }
  return after;
}

export async function saveHabit(
  repo: HabitRepository,
  draft: HabitDraft,
  existing: Habit | null,
  position: number,
): Promise<Result<void>> {
  const valid = validateHabit(draft);
  if (!valid.ok) return valid;
  try {
    if (existing) await repo.update(existing.id, valid.value);
    else await repo.create(valid.value, position);
    return ok(undefined);
  } catch (e) {
    return fail((e as Error).message);
  }
}
