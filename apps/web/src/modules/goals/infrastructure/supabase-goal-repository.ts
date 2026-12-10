"use client";

import type { Visibility } from "@/shared/domain/visibility";
import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { GoalRepository } from "../application/goals";
import type { Goal, GoalCategory, GoalDraft, GoalHorizon, GoalStatus } from "../domain/goal";

type Row = {
  id: string;
  owner: string;
  title: string;
  description: string;
  category: string;
  horizon: string;
  target_date: string | null;
  status: string;
  visibility: string;
  goal_steps: { id: string; title: string; done: boolean; position: number }[];
};

const toGoal = (r: Row): Goal => ({
  id: r.id,
  owner: r.owner,
  title: r.title,
  description: r.description,
  category: r.category as GoalCategory,
  horizon: r.horizon as GoalHorizon,
  targetDate: r.target_date,
  status: r.status as GoalStatus,
  visibility: r.visibility as Visibility,
  steps: [...(r.goal_steps ?? [])].sort((a, b) => a.position - b.position),
});

const toRow = (d: GoalDraft) => ({
  title: d.title,
  description: d.description,
  category: d.category,
  horizon: d.horizon,
  target_date: d.targetDate,
  visibility: d.visibility,
});

export const supabaseGoalRepository: GoalRepository = {
  async byOwner(owner) {
    const rows = unwrap(
      await supabase().from("goals").select("*, goal_steps(id, title, done, position)").eq("owner", owner).order("position").order("created_at"),
    ) as Row[];
    return rows.map(toGoal);
  },
  async create(d) {
    return toGoal({ ...(unwrap(await supabase().from("goals").insert(toRow(d)).select().single()) as Row), goal_steps: [] });
  },
  async update(id, d) {
    unwrap(await supabase().from("goals").update(toRow(d)).eq("id", id));
  },
  async setStatus(id, status) {
    unwrap(await supabase().from("goals").update({ status, completed_at: status === "done" ? new Date().toISOString() : null }).eq("id", id));
  },
  async remove(id) {
    unwrap(await supabase().from("goals").delete().eq("id", id));
  },
  async addStep(goalId, title, position) {
    unwrap(await supabase().from("goal_steps").insert({ goal_id: goalId, title, position }));
  },
  async setStepDone(stepId, done) {
    unwrap(await supabase().from("goal_steps").update({ done }).eq("id", stepId));
  },
  async removeStep(stepId) {
    unwrap(await supabase().from("goal_steps").delete().eq("id", stepId));
  },
};
