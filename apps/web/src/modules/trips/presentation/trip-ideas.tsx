"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, CalendarPlus, ExternalLink, Heart, Trash2, Undo2, X } from "lucide-react";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { isLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { card, chip, field, focusRing, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { addIdea } from "../application/trips";
import { itinerary, moved, tripDays, type Idea } from "../domain/itinerary";
import { linkHost } from "@/shared/domain/link";
import { dayTitle, type Trip } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";

const iconButton = `rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30 ${focusRing}`;

export function TripIdeas({ trip, ideas, me, manages, onChanged }: { trip: Trip; ideas: Idea[]; me: string; manages: boolean; onChanged: () => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [discarding, setDiscarding] = useState<{ id: string; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = tripDays(trip.startsOn, trip.endsOn);
  const plan = itinerary(ideas, days);
  const profiles = useProfiles(ideas.map((i) => i.author));

  /** Devuelve si salió bien. */
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    try {
      await action();
      await onChanged();
      setError(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function propose(e: React.FormEvent) {
    e.preventDefault();
    const added = await run(async () => {
      const r = await addIdea(repo, trip.id, { title, link });
      if (!r.ok) throw new Error(r.error);
    });
    if (added) {
      setTitle("");
      setLink("");
    }
  }

  async function discard(e: React.FormEvent) {
    e.preventDefault();
    if (discarding && (await run(() => repo.discardIdea(discarding.id, discarding.reason)))) setDiscarding(null);
  }

  const dayPicker = (idea: Idea) =>
    days.length ? (
      <label className={`${chip} relative inline-flex items-center gap-1.5 has-focus-visible:ring-2 has-focus-visible:ring-ring`}>
        <CalendarPlus className="size-4" aria-hidden /> {idea.day ? "Mover" : "Poner en un día"}
        <select
          aria-label={`Día para ${idea.title}`}
          value={idea.day && days.includes(idea.day) ? idea.day : ""}
          disabled={busy}
          onChange={(e) => {
            const day = e.target.value;
            if (isLocalDate(day)) run(() => repo.planIdea(idea.id, day as LocalDate));
          }}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          <option value="">Elegí un día</option>
          {days.map((d) => (
            <option key={d} value={d}>
              {dayTitle(d)}
            </option>
          ))}
        </select>
      </label>
    ) : null;

  const about = (idea: Idea) => {
    const p = profiles.get(idea.author);
    return (
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{idea.title}</p>
        <p className="text-[14px] text-muted-foreground">
          {idea.author === me ? "Idea tuya" : `Idea de ${p?.displayName || p?.handle || "…"}`}
          {idea.link ? (
            <>
              {" · "}
              <a href={idea.link} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 rounded underline underline-offset-4 ${focusRing}`}>
                {linkHost(idea.link)} <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </>
          ) : null}
        </p>
      </div>
    );
  };

  const voteButton = (idea: Idea) => {
    const mine = idea.votes.includes(me);
    return (
      <button type="button" disabled={busy} aria-pressed={mine} aria-label={`Me gusta: ${idea.title}`} onClick={() => run(() => repo.vote(idea.id, me, !mine))} className={`${chip} inline-flex shrink-0 items-center gap-1.5 font-semibold tabular-nums`}>
        <Heart className={`size-4 ${mine ? "fill-current" : ""}`} aria-hidden /> {idea.votes.length}
      </button>
    );
  };

  const discardButton = (idea: Idea) =>
    discarding?.id === idea.id ? (
      <form onSubmit={discard} className="flex w-full flex-wrap gap-2">
        <input autoFocus required value={discarding.reason} onChange={(e) => setDiscarding({ id: idea.id, reason: e.target.value })} placeholder="¿Por qué no se puede?" aria-label="Motivo" className={`${field} min-w-0 flex-1 basis-52`} maxLength={200} />
        <button disabled={busy || !discarding.reason.trim()} className={pillButton}>
          Descartar
        </button>
        <button type="button" onClick={() => setDiscarding(null)} className={ghostButton}>
          Cancelar
        </button>
      </form>
    ) : (
      <button type="button" disabled={busy} onClick={() => setDiscarding({ id: idea.id, reason: "" })} className={`${chip} inline-flex items-center gap-1.5`}>
        <X className="size-4" aria-hidden /> Descartar
      </button>
    );

  const again = (idea: Idea) => (
    <button type="button" disabled={busy} onClick={() => run(() => repo.proposeAgain(idea.id))} className={`${chip} inline-flex items-center gap-1.5`}>
      <Undo2 className="size-4" aria-hidden /> Volver a ideas
    </button>
  );

  const removeButton = (idea: Idea) =>
    idea.author === me || manages ? (
      <button type="button" disabled={busy} aria-label={`Borrar ${idea.title}`} onClick={() => confirm(`¿Borrar “${idea.title}”?`) && run(() => repo.removeIdea(idea.id))} className={`${iconButton} hover:text-destructive`}>
        <Trash2 className="size-4" />
      </button>
    ) : null;

  return (
    <section aria-labelledby="itinerario">
      <h2 id="itinerario" className="mb-2.5 text-[24px] font-semibold">
        Qué vamos a hacer
      </h2>
      {error ? <p role="alert" className="mb-3 text-sm text-destructive">{error}</p> : null}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-7 gap-y-6 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <h3 className="text-[18px] font-semibold">Ideas</h3>
          <form onSubmit={propose} className={`${card} flex flex-col gap-2 p-4`}>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="¿Qué podríamos hacer?" aria-label="Idea" className={field} maxLength={120} />
            <div className="flex gap-2">
              <input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Enlace (opcional)" aria-label="Enlace de la idea" className={`${field} h-11 min-w-0`} maxLength={500} />
              <button disabled={busy || !title.trim()} className={pillButton}>
                Proponer
              </button>
            </div>
          </form>
          {plan.proposed.length ? (
            <ul className={`${card} divide-y divide-border`}>
              {plan.proposed.map((idea) => (
                <li key={idea.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    {about(idea)}
                    {voteButton(idea)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {dayPicker(idea)}
                    {discardButton(idea)}
                    <span className="ml-auto">{removeButton(idea)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-muted-foreground">No hay ideas por decidir.</p>
          )}
          {plan.discarded.length ? (
            <details className={`${card} p-4`}>
              <summary className={`cursor-pointer rounded font-semibold ${focusRing}`}>Descartadas ({plan.discarded.length})</summary>
              <ul className="mt-2 divide-y divide-border">
                {plan.discarded.map((idea) => (
                  <li key={idea.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="break-words line-through">{idea.title}</p>
                      <p className="text-[14px] break-words text-muted-foreground">{idea.reason}</p>
                    </div>
                    {again(idea)}
                    {removeButton(idea)}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          <h3 className="text-[18px] font-semibold">Ruta</h3>
          {plan.days.length === 0 ? <p className="text-muted-foreground">Cuando el paseo tenga fechas, acá se arma cada día.</p> : null}
          <ol className="flex flex-col gap-3">
            {plan.days.map(({ day, ideas: list, outside }, n) => (
              <li key={day} className={`${card} p-4`}>
                <h4 className="font-semibold">
                  {outside ? null : <span className="text-muted-foreground">Día {n + 1} · </span>}
                  {dayTitle(day)}
                </h4>
                {outside ? <p className="text-[14px] text-destructive">Quedó fuera de las fechas del paseo</p> : null}
                {list.length === 0 ? <p className="mt-1 text-[14px] text-muted-foreground">Libre</p> : null}
                <ol className="divide-y divide-border">
                  {list.map((idea) => {
                    const up = moved(list, idea.id, -1);
                    const down = moved(list, idea.id, 1);
                    return (
                      <li key={idea.id} className="flex flex-col gap-2 py-3 last:pb-0">
                        <div className="flex items-start gap-1">
                          {about(idea)}
                          <button type="button" disabled={busy || !up} aria-label={`Subir ${idea.title}`} onClick={() => up && run(() => repo.orderIdeas(trip.id, up))} className={iconButton}>
                            <ArrowUp className="size-4" />
                          </button>
                          <button type="button" disabled={busy || !down} aria-label={`Bajar ${idea.title}`} onClick={() => down && run(() => repo.orderIdeas(trip.id, down))} className={iconButton}>
                            <ArrowDown className="size-4" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {dayPicker(idea)}
                          {again(idea)}
                          {discardButton(idea)}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
