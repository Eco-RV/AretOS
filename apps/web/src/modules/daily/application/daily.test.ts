import { describe, expect, it } from "vitest";
import type { LocalDate } from "@/shared/domain/local-date";
import type { Checkin, Habit, HabitDraft } from "../domain/habit";
import { getToday, saveHabit, toggleCheckin, type ActivityPublisher, type HabitRepository } from "./daily";

// Repositorio en memoria: prueba los casos de uso sin base de datos.
function memoryRepo(habits: Habit[] = [], checkins: Checkin[] = []): HabitRepository & { checkins: Checkin[]; habits: Habit[] } {
  return {
    habits,
    checkins,
    async listByOwner() {
      return this.habits;
    },
    async checkinsBetween(_o, from, to) {
      return this.checkins.filter((c) => c.date >= from && c.date <= to);
    },
    async create(d: HabitDraft, position: number) {
      const h: Habit = { ...d, id: `h${this.habits.length}`, owner: "u1", position, active: true, since: "2026-12-01" as LocalDate };
      this.habits.push(h);
      return h;
    },
    async update() {},
    async setActive() {},
    async remove() {},
    async check(habitId, date) {
      this.checkins.push({ id: `${habitId}${date}`, habitId, date });
    },
    async uncheck(habitId, date) {
      this.checkins = this.checkins.filter((c) => !(c.habitId === habitId && c.date === date));
    },
  };
}

function spyActivity(): ActivityPublisher & { events: string[] } {
  return {
    events: [],
    async publish(kind, body) {
      this.events.push(`${kind}:${body}`);
    },
  };
}

const h = (id: string, kind: Habit["kind"] = "routine"): Habit => ({
  id,
  owner: "u1",
  title: id,
  kind,
  icon: "",
  days: [0, 1, 2, 3, 4, 5, 6],
  timeOfDay: null,
  dose: "",
  notes: "",
  visibility: "private",
  position: 0,
  active: true,
  since: "2026-12-01" as LocalDate,
});

// 2026-12-10 14:00 UTC = 08:00 en Costa Rica
const now = new Date("2026-12-10T14:00:00Z");

describe("toggleCheckin", () => {
  it("publica el día completo al marcar lo último", async () => {
    const repo = memoryRepo([h("a"), h("b")], [{ id: "x", habitId: "a", date: "2026-12-10" as LocalDate }]);
    const activity = spyActivity();
    const before = await getToday(repo, "u1", now, "America/Costa_Rica");
    expect(before.agenda.done).toBe(1);

    const after = await toggleCheckin({ repo, activity }, before, repo.habits[1]);
    expect(after.agenda.complete).toBe(true);
    expect(activity.events).toContain("day_complete:Completó su día");
    expect(repo.checkins).toHaveLength(2);
  });

  it("desmarcar quita el check y no publica", async () => {
    const repo = memoryRepo([h("a")], [{ id: "x", habitId: "a", date: "2026-12-10" as LocalDate }]);
    const activity = spyActivity();
    const before = await getToday(repo, "u1", now, "America/Costa_Rica");
    const after = await toggleCheckin({ repo, activity }, before, repo.habits[0]);
    expect(after.agenda.done).toBe(0);
    expect(activity.events).toEqual([]);
  });

  it("publica el hito de racha", async () => {
    const days = ["2026-12-08", "2026-12-09"].map((date, i) => ({ id: `${i}`, habitId: "a", date: date as LocalDate }));
    const repo = memoryRepo([{ ...h("a"), since: "2026-12-08" as LocalDate }], days);
    const activity = spyActivity();
    const before = await getToday(repo, "u1", now, "America/Costa_Rica");
    await toggleCheckin({ repo, activity }, before, repo.habits[0]);
    expect(activity.events).toContain("streak:3 días seguidos");
  });
});

describe("saveHabit", () => {
  it("rechaza un hábito sin nombre", async () => {
    const r = await saveHabit(memoryRepo(), { ...h("x"), title: "" }, null, 0);
    expect(r.ok).toBe(false);
  });

  it("guarda un medicamento siempre privado", async () => {
    const repo = memoryRepo();
    const r = await saveHabit(repo, { ...h("Pastilla", "medication"), visibility: "members" }, null, 0);
    expect(r.ok).toBe(true);
    expect(repo.habits[0].visibility).toBe("private");
  });
});
