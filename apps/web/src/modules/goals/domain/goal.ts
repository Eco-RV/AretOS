import { fail, ok, type Result, type Visibility } from "@/shared/domain/visibility";

export type GoalCategory = "personal" | "health" | "career" | "learning" | "finance" | "social" | "fun";
export type GoalHorizon = "week" | "month" | "quarter" | "year" | "life";
export type GoalStatus = "active" | "done" | "paused" | "dropped";

export const goalCategories: { value: GoalCategory; label: string; icon: string }[] = [
  { value: "personal", label: "Personal", icon: "🌱" },
  { value: "health", label: "Salud", icon: "❤️" },
  { value: "career", label: "Carrera", icon: "💼" },
  { value: "learning", label: "Aprender", icon: "📚" },
  { value: "finance", label: "Finanzas", icon: "💰" },
  { value: "social", label: "Gente", icon: "🫂" },
  { value: "fun", label: "Diversión", icon: "🎮" },
];

export const goalHorizons: { value: GoalHorizon; label: string }[] = [
  { value: "week", label: "Esta semana" },
  { value: "month", label: "Este mes" },
  { value: "quarter", label: "Este trimestre" },
  { value: "year", label: "Este año" },
  { value: "life", label: "En la vida" },
];

export const goalStatusLabels: Record<GoalStatus, string> = { active: "En curso", done: "Cumplidas", paused: "En pausa", dropped: "Descartadas" };

export type GoalStep = { id: string; title: string; done: boolean; position: number };

export type Goal = {
  id: string;
  owner: string;
  title: string;
  description: string;
  category: GoalCategory;
  horizon: GoalHorizon;
  targetDate: string | null;
  status: GoalStatus;
  visibility: Visibility;
  steps: GoalStep[];
};

export type GoalDraft = Pick<Goal, "title" | "description" | "category" | "horizon" | "targetDate" | "visibility">;

export function validateGoal(d: GoalDraft): Result<GoalDraft> {
  const title = d.title.trim();
  if (!title) return fail("Ponle nombre a la meta");
  if (title.length > 100) return fail("Nombre muy largo");
  return ok({ ...d, title, description: d.description.trim(), targetDate: d.targetDate || null });
}

/** Progreso 0..1 según los pasos; una meta cumplida es 1. */
export function progress(goal: Pick<Goal, "status" | "steps">): number {
  if (goal.status === "done") return 1;
  if (goal.steps.length === 0) return 0;
  return goal.steps.filter((s) => s.done).length / goal.steps.length;
}

/** Al completar todos los pasos se sugiere cerrar la meta. */
export function readyToComplete(goal: Pick<Goal, "status" | "steps">): boolean {
  return goal.status === "active" && goal.steps.length > 0 && goal.steps.every((s) => s.done);
}
