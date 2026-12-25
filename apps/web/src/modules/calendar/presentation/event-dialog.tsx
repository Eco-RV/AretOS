"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Group } from "@/modules/groups/domain/group";
import { toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { chip, field, pillButton } from "@/shared/presentation/app-shell";
import { saveEvent } from "../application/calendar";
import { eventVisibilityLabels, toTimeInput, type CalendarEvent, type EventVisibility } from "../domain/event";
import { planTimes } from "../domain/plan";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";

const ideas = [
  { icon: "🏀", title: "Básquet" },
  { icon: "🎂", title: "Cumpleaños" },
  { icon: "🍻", title: "Salida" },
];

/** Crea o edita un evento. Montalo solo cuando está abierto y con los grupos cargados: de ahí salen los valores iniciales. */
export function EventDialog({
  event = null,
  plan = false,
  date,
  groups,
  timeZone,
  onClose,
  onSaved,
}: {
  event?: CalendarEvent | null;
  /** Modo plan: siempre se comparte con alguien. */
  plan?: boolean;
  date: LocalDate;
  groups: Group[];
  timeZone: string;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [day, setDay] = useState<string>(event ? toLocalDate(event.startsAt, timeZone) : date);
  const [start, setStart] = useState(event && !event.allDay ? toTimeInput(event.startsAt, timeZone) : "19:00");
  const [end, setEnd] = useState(event?.endsAt ? toTimeInput(event.endsAt, timeZone) : "");
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [location, setLocation] = useState(event?.location ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [visibility, setVisibility] = useState<EventVisibility>(event?.visibility ?? (groups.length ? "group" : plan ? "members" : "private"));
  const [groupId, setGroupId] = useState<string>(event?.groupId ?? groups[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const times = planTimes(day as LocalDate, start, end, allDay, timeZone);
    const r = await saveEvent(repo, { title, description, location, allDay, ...times, visibility, groupId: groupId || null }, event);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved(r.value);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">{event ? "Editar" : "Nuevo"} {plan ? "plan" : "evento"}</DialogTitle>
          <DialogDescription>{plan ? "Ponele fecha y que tu gente diga si va." : "Compartilo con tu familia o tus amigos, o dejalo solo para vos."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {plan && !event ? (
            <div className="flex flex-wrap gap-2" aria-label="Ideas">
              {ideas.map((i) => (
                <button key={i.title} type="button" aria-pressed={title === i.title} onClick={() => setTitle(i.title)} className={chip}>
                  {i.icon} {i.title}
                </button>
              ))}
            </div>
          ) : null}
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={plan ? "¿Qué hacemos?" : "Ej. Cena de Navidad"} className={field} aria-label="Título" maxLength={100} />
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-2 text-sm font-medium sm:col-span-3">
              Día
              <input type="date" required value={day} onChange={(e) => setDay(e.target.value)} className={field} />
            </label>
            {!allDay ? (
              <>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Empieza
                  <input type="time" required value={start} onChange={(e) => setStart(e.target.value)} className={field} />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Termina
                  <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
                </label>
              </>
            ) : null}
            <label className="flex items-center gap-2 self-end pb-3 text-[14px]">
              <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-4 accent-[var(--brand)]" />
              Todo el día
            </label>
          </div>
          <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Lugar (opcional)" className={field} aria-label="Lugar" maxLength={120} />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalles (opcional)"
            className={`${field} h-20 py-2`}
            aria-label="Detalles"
            maxLength={1000}
          />
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Quién lo ve</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(eventVisibilityLabels) as EventVisibility[])
                .filter((v) => (v !== "group" || groups.length > 0) && (v !== "private" || !plan))
                .map((v) => (
                  <button key={v} type="button" aria-pressed={visibility === v} onClick={() => setVisibility(v)} className={chip}>
                    {eventVisibilityLabels[v]}
                  </button>
                ))}
            </div>
          </fieldset>
          {visibility === "group" ? (
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={field} aria-label="Grupo">
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          ) : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {plan && groups.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">Todavía no tenés grupos: solo “Toda la red” le llega a alguien.</p>
          ) : null}
          <button disabled={busy} className={`${pillButton} justify-center`}>
            {busy ? "Guardando…" : plan ? "Guardar plan" : "Guardar evento"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
