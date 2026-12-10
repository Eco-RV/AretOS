"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Flame, Pencil, Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { supabaseActivity } from "@/modules/feed/infrastructure/supabase-activity";
import { addDays, weekday } from "@/shared/domain/local-date";
import { card, focusRing, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { getToday, saveHabit, toggleCheckin, type TodaySnapshot } from "../application/daily";
import { buildAgenda, dayPart, dayPartLabels, greeting, type DayPart } from "../domain/agenda";
import type { Habit } from "../domain/habit";
import { supabaseHabitRepository } from "../infrastructure/supabase-habit-repository";
import { HabitDialog } from "./habit-dialog";

const dayNames = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  return (
    <svg viewBox="0 0 120 120" className="size-32 shrink-0" role="img" aria-label={`${done} de ${total} hechos`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--secondary)" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="var(--brand)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 60 60)"
        style={{ transition: "stroke-dashoffset 600ms cubic-bezier(.65,0,.35,1)", filter: pct === 1 ? "drop-shadow(0 0 8px var(--brand))" : undefined }}
      />
      <text x="60" y="58" textAnchor="middle" className="fill-foreground text-[26px] font-semibold">
        {done}/{total}
      </text>
      <text x="60" y="80" textAnchor="middle" className="fill-muted-foreground text-[12px]">
        {pct === 1 ? "¡día completo!" : "hechos"}
      </text>
    </svg>
  );
}

export function TodayView() {
  const { userId, profile } = useSession();
  const repo = useMemo(() => supabaseHabitRepository(profile.timezone), [profile.timezone]);
  const [snap, setSnap] = useState<TodaySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setSnap(await getToday(repo, userId, new Date(), profile.timezone));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [repo, userId, profile.timezone]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde Supabase
    reload();
  }, [reload]);

  async function toggle(habit: Habit) {
    if (!snap || pending) return;
    setPending(habit.id);
    try {
      setSnap(await toggleCheckin({ repo, activity: supabaseActivity }, snap, habit));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(null);
    }
  }

  const hour = new Date().getHours();
  const name = profile.displayName.split(" ")[0] || profile.handle;

  if (!snap) {
    return (
      <>
        <PageHeader title={`${greeting(hour)}, ${name}`} />
        {error ? <p role="alert" className="text-destructive">{error}</p> : <div className={`${card} h-64 animate-pulse`} />}
      </>
    );
  }

  const { agenda, day, perHabit, today } = snap;
  const groups = (["morning", "afternoon", "evening", "anytime"] as DayPart[])
    .map((part) => ({ part, items: agenda.items.filter((i) => dayPart(i.habit.timeOfDay) === part) }))
    .filter((g) => g.items.length > 0);

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const a = buildAgenda(snap.habits.filter((h) => h.active), snap.checkins, date);
    return { date, ratio: a.total ? a.done / a.total : null, isToday: date === today };
  });

  const inactive = snap.habits.filter((h) => h.active && !agenda.items.some((i) => i.habit.id === h.id));

  return (
    <>
      <PageHeader
        title={`${greeting(hour)}, ${name}`}
        subtitle={`Hoy es ${dayNames[weekday(today)]} ${Number(today.slice(8))}. Revisá tu día.`}
        action={
          <button
            className={pillButton}
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-[18px]" /> Agregar hábito
          </button>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className={`${card} overflow-hidden`} aria-label="Lo de hoy">
          {agenda.total === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-lg font-semibold">Tu día está vacío</p>
              <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
                Agregá tus rutinas de la mañana, medicamentos y cuidados. Cada mañana los vas marcando y Aret lleva tus rachas.
              </p>
              <button
                className={`${pillButton} mt-6`}
                onClick={() => {
                  setEditing(null);
                  setDialogOpen(true);
                }}
              >
                <Plus className="size-[18px]" /> Primer hábito
              </button>
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.part}>
                <h2 className="border-b border-border px-5 pt-5 pb-2 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {dayPartLabels[g.part]}
                </h2>
                <ul>
                  {g.items.map(({ habit, done }) => {
                    const streak = perHabit.get(habit.id)?.current ?? 0;
                    return (
                      <li key={habit.id} className="group flex items-center gap-3 border-b border-border/60 px-4 py-3 last:border-b-0 sm:px-5">
                        <button
                          onClick={() => toggle(habit)}
                          disabled={pending === habit.id}
                          aria-pressed={done}
                          aria-label={`${done ? "Desmarcar" : "Marcar"} ${habit.title}`}
                          className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 transition-all ${focusRing} ${
                            done ? "border-brand bg-brand text-black shadow-[0_0_18px_-4px_var(--brand)]" : "border-border hover:border-brand/60"
                          }`}
                        >
                          {done ? <Check className="size-5" strokeWidth={3} /> : <span className="text-lg">{habit.icon}</span>}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-[16px] ${done ? "text-muted-foreground line-through decoration-brand/60" : "font-medium"}`}>
                            {habit.title}
                          </p>
                          <p className="truncate text-[13px] text-muted-foreground">
                            {[habit.timeOfDay, habit.dose, habit.notes].filter(Boolean).join(" · ") || (habit.kind === "medication" ? "🔒 privado" : "")}
                          </p>
                        </div>
                        {streak > 1 ? (
                          <span className="flex items-center gap-1 text-[13px] text-muted-foreground" title="Racha de este hábito">
                            <Flame className="size-4 text-brand" /> {streak}
                          </span>
                        ) : null}
                        <button
                          aria-label={`Editar ${habit.title}`}
                          onClick={() => {
                            setEditing(habit);
                            setDialogOpen(true);
                          }}
                          className={`rounded-full p-2 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:bg-accent ${focusRing}`}
                        >
                          <Pencil className="size-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
          {error ? <p role="alert" className="px-5 py-3 text-sm text-destructive">{error}</p> : null}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className={`${card} flex items-center gap-5 p-5`}>
            <ProgressRing done={agenda.done} total={agenda.total} />
            <div>
              <p className="flex items-center gap-2 text-[34px] leading-none font-semibold">
                <Flame className="size-8 text-brand" /> {day.current}
              </p>
              <p className="mt-1 text-[14px] text-muted-foreground">{day.current === 1 ? "día completo seguido" : "días completos seguidos"}</p>
              <p className="mt-3 text-[13px] text-muted-foreground">Mejor racha: {day.best}</p>
            </div>
          </div>

          <div className={`${card} p-5`}>
            <h2 className="mb-3 text-[15px] font-semibold">Últimos 7 días</h2>
            <ol className="flex justify-between gap-1">
              {week.map((d) => (
                <li key={d.date} className="flex flex-col items-center gap-1.5">
                  <span
                    className={`flex size-9 items-center justify-center rounded-full text-[12px] ${d.isToday ? "ring-2 ring-brand/50" : ""}`}
                    style={{
                      background: d.ratio === null ? "var(--secondary)" : `color-mix(in oklab, var(--brand) ${Math.round(d.ratio * 100)}%, var(--secondary))`,
                      color: d.ratio !== null && d.ratio > 0.6 ? "#000" : undefined,
                    }}
                    title={d.ratio === null ? "Nada programado" : `${Math.round(d.ratio * 100)} %`}
                  >
                    {d.ratio === 1 ? <Check className="size-4" strokeWidth={3} /> : Number(d.date.slice(8))}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{["D", "L", "K", "M", "J", "V", "S"][weekday(d.date)]}</span>
                </li>
              ))}
            </ol>
          </div>

          {inactive.length ? (
            <div className={`${card} p-5`}>
              <h2 className="mb-2 text-[15px] font-semibold">Hoy no tocan</h2>
              <ul className="flex flex-col gap-1">
                {inactive.map((h) => (
                  <li key={h.id}>
                    <button
                      onClick={() => {
                        setEditing(h);
                        setDialogOpen(true);
                      }}
                      className={`w-full rounded-lg px-2 py-1.5 text-left text-[14px] text-muted-foreground hover:bg-accent ${focusRing}`}
                    >
                      {h.icon} {h.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>

      <HabitDialog
        open={dialogOpen}
        habit={editing}
        onClose={() => setDialogOpen(false)}
        onSave={async (draft) => {
          const r = await saveHabit(repo, draft, editing, snap.habits.length);
          if (!r.ok) return r.error;
          await reload();
          return null;
        }}
        onDelete={async (h) => {
          await repo.remove(h.id);
          await reload();
        }}
      />
    </>
  );
}
