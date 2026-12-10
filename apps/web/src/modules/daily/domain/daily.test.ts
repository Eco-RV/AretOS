import { describe, expect, it } from "vitest";
import { localDate, toLocalDate, monthGrid, type LocalDate } from "@/shared/domain/local-date";
import { buildAgenda } from "./agenda";
import { validateHabit, type Checkin, type Habit } from "./habit";
import { dayStreak, habitStreak, reachedMilestone } from "./streaks";

const d = (s: string) => localDate(s);

function habit(id: string, days = [0, 1, 2, 3, 4, 5, 6], since = "2026-12-01", extra: Partial<Habit> = {}): Habit {
  return {
    id,
    owner: "u1",
    title: id,
    kind: "routine",
    icon: "",
    days,
    timeOfDay: null,
    dose: "",
    notes: "",
    visibility: "private",
    position: 0,
    active: true,
    since: d(since),
    ...extra,
  };
}

const ck = (habitId: string, ...dates: string[]): Checkin[] =>
  dates.map((date, i) => ({ id: `${habitId}-${i}`, habitId, date: date as LocalDate }));

describe("toLocalDate", () => {
  it("usa la fecha de Costa Rica, no la UTC", () => {
    // 2026-12-10 03:00 UTC = 2026-12-09 21:00 en CR
    expect(toLocalDate(new Date("2026-12-10T03:00:00Z"), "America/Costa_Rica")).toBe("2026-12-09");
    // 6:30 a. m. en CR sigue siendo ese día
    expect(toLocalDate(new Date("2026-12-10T12:30:00Z"), "America/Costa_Rica")).toBe("2026-12-10");
  });
});

describe("monthGrid", () => {
  it("cubre el mes en semanas de domingo a sábado", () => {
    const grid = monthGrid(d("2026-12-15"));
    expect(grid[0][0]).toBe("2026-11-29");
    expect(grid.flat()).toContain("2026-12-31");
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });
});

describe("habitStreak", () => {
  it("cuenta días seguidos con check", () => {
    const h = habit("agua");
    const s = habitStreak(h, ck("agua", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"), d("2026-12-10"));
    expect(s).toEqual({ current: 4, best: 4 });
  });

  it("hoy pendiente no corta la racha", () => {
    const h = habit("agua");
    const s = habitStreak(h, ck("agua", "2026-12-08", "2026-12-09"), d("2026-12-10"));
    expect(s.current).toBe(2);
  });

  it("un día fallado corta la racha pero guarda la mejor", () => {
    const h = habit("agua");
    const s = habitStreak(h, ck("agua", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-05"), d("2026-12-05"));
    expect(s).toEqual({ current: 1, best: 3 });
  });

  it("los días que no tocan no cortan", () => {
    // Lunes, miércoles y viernes. 2026-12-07 es lunes.
    const h = habit("gym", [1, 3, 5]);
    const s = habitStreak(h, ck("gym", "2026-12-07", "2026-12-09", "2026-12-11"), d("2026-12-13"));
    expect(s.current).toBe(3);
  });

  it("no cuenta antes de que el hábito existiera", () => {
    const h = habit("leer", undefined, "2026-12-09");
    expect(habitStreak(h, ck("leer", "2026-12-09", "2026-12-10"), d("2026-12-10")).current).toBe(2);
  });
});

describe("dayStreak", () => {
  it("solo cuenta días con todo lo programado hecho", () => {
    const a = habit("a");
    const b = habit("b");
    const checkins = [...ck("a", "2026-12-08", "2026-12-09", "2026-12-10"), ...ck("b", "2026-12-09", "2026-12-10")];
    expect(dayStreak([a, b], checkins, d("2026-12-10"))).toEqual({ current: 2, best: 2 });
  });

  it("sin hábitos no hay racha", () => {
    expect(dayStreak([], [], d("2026-12-10"))).toEqual({ current: 0, best: 0 });
  });
});

describe("buildAgenda", () => {
  it("ordena por hora y marca lo hecho", () => {
    const pastilla = habit("pastilla", undefined, undefined, { kind: "medication", timeOfDay: "07:00" });
    const cama = habit("cama", undefined, undefined, { timeOfDay: "06:30" });
    const leer = habit("leer");
    const gym = habit("gym", [1]); // 2026-12-10 es jueves: no toca
    const agenda = buildAgenda([leer, pastilla, gym, cama], ck("cama", "2026-12-10"), d("2026-12-10"));
    expect(agenda.items.map((i) => i.habit.id)).toEqual(["cama", "pastilla", "leer"]);
    expect(agenda.done).toBe(1);
    expect(agenda.total).toBe(3);
    expect(agenda.complete).toBe(false);
  });
});

describe("validateHabit", () => {
  const base = { title: "  Pastilla  ", kind: "medication" as const, icon: "", days: [1, 1, 3], timeOfDay: null, dose: "", notes: "", visibility: "members" as const };

  it("fuerza los medicamentos a privado", () => {
    const r = validateHabit(base);
    expect(r.ok && r.value.visibility).toBe("private");
    expect(r.ok && r.value.title).toBe("Pastilla");
    expect(r.ok && r.value.days).toEqual([1, 3]);
  });

  it("exige nombre y al menos un día", () => {
    expect(validateHabit({ ...base, title: " " }).ok).toBe(false);
    expect(validateHabit({ ...base, days: [] }).ok).toBe(false);
  });
});

describe("reachedMilestone", () => {
  it("detecta el cruce de un hito", () => {
    expect(reachedMilestone(6, 7)).toBe(7);
    expect(reachedMilestone(7, 8)).toBeNull();
  });
});
