"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2, Trophy, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/modules/auth/presentation/session";
import { visibilityLabels, type Visibility } from "@/shared/domain/visibility";
import { card, chip, field, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { saveGoal } from "../application/goals";
import {
  goalCategories,
  goalHorizons,
  goalStatusLabels,
  progress,
  readyToComplete,
  type Goal,
  type GoalCategory,
  type GoalDraft,
  type GoalHorizon,
  type GoalStatus,
} from "../domain/goal";
import { supabaseGoalRepository as repo } from "../infrastructure/supabase-goal-repository";

const empty: GoalDraft = { title: "", description: "", category: "personal", horizon: "year", targetDate: null, visibility: "private" };

function GoalDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [d, setD] = useState<GoalDraft>(empty);
  const [steps, setSteps] = useState("");
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof GoalDraft>(k: K, v: GoalDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await saveGoal(repo, d, null, steps.split("\n"));
    if (!r.ok) return setError(r.error);
    setD(empty);
    setSteps("");
    setError(null);
    onSaved();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Nueva meta</DialogTitle>
          <DialogDescription>Algo que querés lograr. Partila en pasos para ver el avance.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <input required value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="Ej. Terminar la maestría" className={field} aria-label="Meta" maxLength={100} />
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Área</legend>
            <div className="flex flex-wrap gap-2">
              {goalCategories.map((c) => (
                <button key={c.value} type="button" aria-pressed={d.category === c.value} onClick={() => set("category", c.value as GoalCategory)} className={chip}>
                  {c.icon} {c.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Horizonte
              <select value={d.horizon} onChange={(e) => set("horizon", e.target.value as GoalHorizon)} className={field}>
                {goalHorizons.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Fecha objetivo
              <input type="date" value={d.targetDate ?? ""} onChange={(e) => set("targetDate", e.target.value || null)} className={field} />
            </label>
          </div>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Pasos (uno por línea)
            <textarea value={steps} onChange={(e) => setSteps(e.target.value)} className={`${field} h-28 py-2`} placeholder={"Entregar el módulo 4\nProyecto final\nDefensa"} />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Quién la ve
            <select value={d.visibility} onChange={(e) => set("visibility", e.target.value as Visibility)} className={field}>
              {(Object.keys(visibilityLabels) as Visibility[]).map((v) => (
                <option key={v} value={v}>
                  {visibilityLabels[v]}
                </option>
              ))}
            </select>
          </label>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button className={`${pillButton} justify-center`}>Guardar meta</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GoalCard({ goal, editable, onChanged }: { goal: Goal; editable: boolean; onChanged?: () => void }) {
  const [newStep, setNewStep] = useState("");
  const pct = progress(goal);
  const cat = goalCategories.find((c) => c.value === goal.category);
  const run = async (fn: () => Promise<void>) => {
    await fn();
    onChanged?.();
  };

  return (
    <article className={`${card} p-5`}>
      <div className="flex items-start gap-3">
        <span className="text-2xl" aria-hidden>
          {cat?.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`text-[17px] font-semibold ${goal.status === "done" ? "text-muted-foreground line-through decoration-brand" : ""}`}>{goal.title}</h3>
          <p className="text-[13px] text-muted-foreground">
            {cat?.label} · {goalHorizons.find((h) => h.value === goal.horizon)?.label}
            {goal.targetDate ? ` · para el ${new Date(`${goal.targetDate}T12:00:00Z`).toLocaleDateString("es-CR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}` : ""}
            {editable ? ` · ${visibilityLabels[goal.visibility]}` : ""}
          </p>
        </div>
        {editable ? (
          <button
            aria-label={`Borrar ${goal.title}`}
            onClick={() => confirm(`¿Borrar “${goal.title}”?`) && run(() => repo.remove(goal.id))}
            className={`rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
      </div>

      {goal.steps.length ? (
        <ul className="mt-4 flex flex-col gap-1">
          {goal.steps.map((s) => (
            <li key={s.id} className="group flex items-center gap-2">
              <button
                disabled={!editable}
                aria-pressed={s.done}
                aria-label={`${s.done ? "Desmarcar" : "Marcar"} ${s.title}`}
                onClick={() => run(() => repo.setStepDone(s.id, !s.done))}
                className={`flex size-6 shrink-0 items-center justify-center rounded-md border ${focusRing} ${s.done ? "border-brand bg-brand text-black" : "border-border"}`}
              >
                {s.done ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </button>
              <span className={`flex-1 text-[15px] ${s.done ? "text-muted-foreground line-through" : ""}`}>{s.title}</span>
              {editable ? (
                <button aria-label={`Quitar ${s.title}`} onClick={() => run(() => repo.removeStep(s.id))} className="rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
                  <X className="size-3.5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {editable && goal.status === "active" ? (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newStep.trim()) return;
            run(() => repo.addStep(goal.id, newStep.trim(), goal.steps.length));
            setNewStep("");
          }}
        >
          <input value={newStep} onChange={(e) => setNewStep(e.target.value)} placeholder="Agregar paso" className={`${field} h-9 text-[14px]`} aria-label="Nuevo paso" maxLength={120} />
        </form>
      ) : null}

      {editable ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {goal.status !== "done" ? (
            <button onClick={() => run(() => repo.setStatus(goal.id, "done"))} className={`${readyToComplete(goal) ? pillButton : ghostButton} h-9 text-[14px]`}>
              <Trophy className="size-4" /> Cumplida
            </button>
          ) : (
            <button onClick={() => run(() => repo.setStatus(goal.id, "active"))} className={`${ghostButton} h-9 text-[14px]`}>
              Reabrir
            </button>
          )}
          {goal.status === "active" ? (
            <button onClick={() => run(() => repo.setStatus(goal.id, "paused"))} className={`${ghostButton} h-9 text-[14px]`}>
              Pausar
            </button>
          ) : goal.status === "paused" ? (
            <button onClick={() => run(() => repo.setStatus(goal.id, "active"))} className={`${ghostButton} h-9 text-[14px]`}>
              Retomar
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function GoalsView() {
  const { userId } = useSession();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [tab, setTab] = useState<GoalStatus>("active");
  const [open, setOpen] = useState(false);

  const reload = useCallback(() => repo.byOwner(userId).then(setGoals), [userId]);
  useEffect(() => {
    reload();
  }, [reload]);

  const shown = (goals ?? []).filter((g) => (tab === "paused" ? g.status === "paused" || g.status === "dropped" : g.status === tab));
  const count = (s: GoalStatus) => (goals ?? []).filter((g) => g.status === s).length;

  return (
    <>
      <PageHeader
        title="Metas"
        subtitle="Tus objetivos, partidos en pasos. Compartí los que querás que tu gente vea."
        action={
          <button className={pillButton} onClick={() => setOpen(true)}>
            <Plus className="size-[18px]" /> Nueva meta
          </button>
        }
      />
      <div className="mb-5 flex flex-wrap gap-2" aria-label="Estado">
        {(["active", "done", "paused"] as GoalStatus[]).map((s) => (
          <button key={s} aria-pressed={tab === s} onClick={() => setTab(s)} className={chip}>
            {goalStatusLabels[s]} <span className="ml-1 text-muted-foreground">{count(s)}</span>
          </button>
        ))}
      </div>
      {goals === null ? (
        <div className={`${card} h-40 animate-pulse`} />
      ) : shown.length === 0 ? (
        <div className={`${card} p-10 text-center`}>
          <p className="text-lg font-semibold">{tab === "active" ? "Sin metas en curso" : "Nada por aquí"}</p>
          {tab === "active" ? <p className="mt-2 text-muted-foreground">¿Qué querés lograr este año?</p> : null}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((g) => (
            <GoalCard key={g.id} goal={g} editable onChanged={reload} />
          ))}
        </div>
      )}
      <GoalDialog open={open} onClose={() => setOpen(false)} onSaved={reload} />
    </>
  );
}
