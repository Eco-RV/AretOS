"use client";

import { localDate, toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import type { Visibility } from "@/shared/domain/visibility";
import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { HabitRepository } from "../application/daily";
import type { Habit, HabitDraft, HabitKind } from "../domain/habit";

type HabitRow = {
  id: string;
  owner: string;
  title: string;
  kind: string;
  icon: string;
  days: number[];
  time_of_day: string | null;
  dose: string;
  notes: string;
  visibility: string;
  position: number;
  active: boolean;
  created_at: string;
};

export function supabaseHabitRepository(timeZone: string): HabitRepository {
  const toHabit = (r: HabitRow): Habit => ({
    id: r.id,
    owner: r.owner,
    title: r.title,
    kind: r.kind as HabitKind,
    icon: r.icon,
    days: r.days,
    timeOfDay: r.time_of_day ? r.time_of_day.slice(0, 5) : null,
    dose: r.dose,
    notes: r.notes,
    visibility: r.visibility as Visibility,
    position: r.position,
    active: r.active,
    since: toLocalDate(new Date(r.created_at), timeZone),
  });

  const toRow = (d: HabitDraft) => ({
    title: d.title,
    kind: d.kind,
    icon: d.icon,
    days: d.days,
    time_of_day: d.timeOfDay,
    dose: d.dose,
    notes: d.notes,
    visibility: d.visibility,
  });

  return {
    async listByOwner(owner) {
      const rows = unwrap(await supabase().from("habits").select("*").eq("owner", owner).order("position")) as HabitRow[];
      return rows.map(toHabit);
    },

    async checkinsBetween(owner, from, to) {
      const rows = unwrap(
        await supabase().from("checkins").select("id, habit_id, local_date").eq("owner", owner).gte("local_date", from).lte("local_date", to),
      ) as { id: string; habit_id: string; local_date: string }[];
      return rows.map((r) => ({ id: r.id, habitId: r.habit_id, date: localDate(r.local_date) }));
    },

    async create(d, position) {
      const row = unwrap(await supabase().from("habits").insert({ ...toRow(d), position }).select().single()) as HabitRow;
      return toHabit(row);
    },

    async update(id, d) {
      unwrap(await supabase().from("habits").update(toRow(d)).eq("id", id));
    },

    async setActive(id, active) {
      unwrap(await supabase().from("habits").update({ active }).eq("id", id));
    },

    async remove(id) {
      unwrap(await supabase().from("habits").delete().eq("id", id));
    },

    async check(habitId, date: LocalDate) {
      unwrap(await supabase().from("checkins").upsert({ habit_id: habitId, local_date: date }, { onConflict: "habit_id,local_date" }));
    },

    async uncheck(habitId, date: LocalDate) {
      unwrap(await supabase().from("checkins").delete().eq("habit_id", habitId).eq("local_date", date));
    },
  };
}
