"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chip, field, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { visibilityLabels, type Visibility } from "@/shared/domain/visibility";
import { defaultIcon, habitKinds, weekdayShort, type Habit, type HabitDraft, type HabitKind } from "../domain/habit";

const emptyDraft: HabitDraft = {
  title: "",
  kind: "routine",
  icon: "",
  days: [0, 1, 2, 3, 4, 5, 6],
  timeOfDay: null,
  dose: "",
  notes: "",
  visibility: "private",
};

const suggestions: { title: string; kind: HabitKind; icon: string; timeOfDay?: string }[] = [
  { title: "Tender la cama", kind: "routine", icon: "🛏️", timeOfDay: "06:30" },
  { title: "Tomar agua al despertar", kind: "care", icon: "💧", timeOfDay: "06:30" },
  { title: "Vitaminas", kind: "medication", icon: "💊", timeOfDay: "07:00" },
  { title: "Skincare", kind: "care", icon: "🧴", timeOfDay: "21:30" },
  { title: "Leer 20 minutos", kind: "routine", icon: "📖" },
  { title: "Moverme 30 minutos", kind: "workout", icon: "🏃" },
  { title: "Planear el día", kind: "routine", icon: "🗒️", timeOfDay: "07:30" },
  { title: "Hilo dental", kind: "care", icon: "🦷", timeOfDay: "22:00" },
];

export function HabitDialog({
  open,
  habit,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  habit: Habit | null;
  onClose: () => void;
  onSave: (draft: HabitDraft) => Promise<string | null>;
  onDelete?: (habit: Habit) => Promise<void>;
}) {
  const [draft, setDraft] = useState<HabitDraft>(habit ?? emptyDraft);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(habit?.id ?? "new");

  // Reinicia el formulario al abrir otro hábito.
  const currentKey = habit?.id ?? "new";
  if (open && key !== currentKey) {
    setKey(currentKey);
    setDraft(habit ?? emptyDraft);
    setError(null);
  }

  const set = <K extends keyof HabitDraft>(k: K, v: HabitDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const isMed = draft.kind === "medication";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const err = await onSave({ ...draft, icon: draft.icon || defaultIcon(draft.kind) });
    setBusy(false);
    if (err) setError(err);
    else {
      setDraft(emptyDraft);
      onClose();
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{habit ? "Editar hábito" : "Nuevo hábito"}</DialogTitle>
          <DialogDescription>Rutinas, medicamentos y cuidados que revisás cada mañana.</DialogDescription>
        </DialogHeader>

        {!habit ? (
          <div className="flex flex-wrap gap-2" aria-label="Sugerencias">
            {suggestions.map((s) => (
              <button
                key={s.title}
                type="button"
                className={chip}
                onClick={() => setDraft({ ...emptyDraft, title: s.title, kind: s.kind, icon: s.icon, timeOfDay: s.timeOfDay ?? null })}
              >
                {s.icon} {s.title}
              </button>
            ))}
          </div>
        ) : null}

        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex gap-2">
            <input
              aria-label="Ícono"
              value={draft.icon}
              onChange={(e) => set("icon", e.target.value.slice(0, 4))}
              placeholder={defaultIcon(draft.kind)}
              className={`${field} w-14 text-center text-xl`}
            />
            <input
              aria-label="Nombre"
              required
              value={draft.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Ej. Tomar la pastilla de la presión"
              className={field}
              maxLength={80}
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Tipo</legend>
            <div className="flex flex-wrap gap-2">
              {habitKinds.map((k) => (
                <button key={k.value} type="button" aria-pressed={draft.kind === k.value} onClick={() => set("kind", k.value)} className={chip}>
                  {k.icon} {k.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Qué días</legend>
            <div className="flex gap-1.5">
              {weekdayShort.map((label, i) => {
                const on = draft.days.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={on}
                    aria-label={["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][i]}
                    onClick={() => set("days", on ? draft.days.filter((d) => d !== i) : [...draft.days, i])}
                    className={`${chip} size-10 px-0`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Hora (opcional)
              <input type="time" value={draft.timeOfDay ?? ""} onChange={(e) => set("timeOfDay", e.target.value || null)} className={field} />
            </label>
            {isMed ? (
              <label className="flex flex-col gap-2 text-sm font-medium">
                Dosis
                <input value={draft.dose} onChange={(e) => set("dose", e.target.value)} placeholder="Ej. 1 tableta 50 mg" className={field} maxLength={60} />
              </label>
            ) : (
              <label className="flex flex-col gap-2 text-sm font-medium">
                Quién lo ve
                <select value={draft.visibility} onChange={(e) => set("visibility", e.target.value as Visibility)} className={field}>
                  {(Object.keys(visibilityLabels) as Visibility[]).map((v) => (
                    <option key={v} value={v}>
                      {visibilityLabels[v]}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {isMed ? <p className="-mt-2 text-[13px] text-muted-foreground">🔒 Los medicamentos son siempre privados: nadie más los ve.</p> : null}

          <label className="flex flex-col gap-2 text-sm font-medium">
            Nota
            <input value={draft.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Con comida, antes de dormir…" className={field} maxLength={280} />
          </label>

          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {habit && onDelete ? (
              <button
                type="button"
                className={`${ghostButton} text-destructive`}
                onClick={async () => {
                  if (!confirm(`¿Borrar “${habit.title}” y su historial?`)) return;
                  await onDelete(habit);
                  onClose();
                }}
              >
                Borrar
              </button>
            ) : (
              <span />
            )}
            <button type="submit" disabled={busy} className={pillButton}>
              {busy ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
