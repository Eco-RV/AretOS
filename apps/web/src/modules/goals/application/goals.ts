import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateGoal, type Goal, type GoalDraft, type GoalStatus } from "../domain/goal";

export type GoalRepository = {
  byOwner(owner: string): Promise<Goal[]>;
  create(d: GoalDraft): Promise<Goal>;
  update(id: string, d: GoalDraft): Promise<void>;
  setStatus(id: string, status: GoalStatus): Promise<void>;
  remove(id: string): Promise<void>;
  addStep(goalId: string, title: string, position: number): Promise<void>;
  setStepDone(stepId: string, done: boolean): Promise<void>;
  removeStep(stepId: string): Promise<void>;
};

export async function saveGoal(repo: GoalRepository, d: GoalDraft, existing: Goal | null, steps: string[] = []): Promise<Result<void>> {
  const v = validateGoal(d);
  if (!v.ok) return v;
  try {
    if (existing) {
      await repo.update(existing.id, v.value);
    } else {
      const goal = await repo.create(v.value);
      const clean = steps.map((s) => s.trim()).filter(Boolean);
      for (const [i, s] of clean.entries()) await repo.addStep(goal.id, s, i);
    }
    return ok(undefined);
  } catch (e) {
    return fail((e as Error).message);
  }
}
