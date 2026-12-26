"use client";

import { useState } from "react";
import type { LocalDate } from "@/shared/domain/local-date";
import { card, field, pillButton } from "@/shared/presentation/app-shell";
import { money, parseMoney } from "../domain/money";
import { savingsPlan } from "../domain/savings";
import { longDate, type Trip } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";
import { Labeled } from "./labeled";

function Bar({ percent, color, label }: { percent: number; color?: string; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-[18px] overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

/** Mi ahorro. Los montos de los demás no llegan nunca al navegador. */
export function TripSavings({ trip, goal, saved, progress, accent, me, today, onChanged }: { trip: Trip; goal: number | null; saved: number; progress: number | null; accent: string; me: string; today: LocalDate; onChanged: () => void }) {
  const [text, setText] = useState(saved ? money(saved).slice(1) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const by = trip.saveBy ?? trip.startsOn;
  const plan = goal === null ? null : savingsPlan(goal, saved, today, by);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim() ? parseMoney(text) : 0;
    if (value === null || value >= 1e10) return setError("Revisá el monto");
    setBusy(true);
    try {
      await repo.saveSavings(trip.id, me, value);
      setError(null);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="ahorro">
      <h2 id="ahorro" className="mb-2.5 flex min-h-11 items-center text-[24px] font-semibold">
        Tu ahorro
      </h2>
      <div className={`${card} flex flex-col gap-4 p-5`}>
        {plan === null || goal === null ? (
          <p className="text-muted-foreground">Cuando haya un estimado, acá sale cuánto guardar por mes.</p>
        ) : (
          <>
            {plan.status === "monthly" ? (
              <div>
                <p className="text-muted-foreground">{plan.months === 1 ? "Te falta guardar" : "Guardá por mes"}</p>
                <p className="font-heading text-[44px] leading-tight font-semibold tabular-nums">{money(plan.perMonth)}</p>
                <p className="text-[14px] text-muted-foreground">{plan.months === 1 ? `Antes del ${longDate(by!)}` : `Durante ${plan.months} meses, hasta el ${longDate(by!)}`}</p>
              </div>
            ) : plan.status === "done" ? (
              <p className="font-heading text-[26px] font-semibold">Ya tenés lo tuyo</p>
            ) : (
              <p>
                Te faltan <strong className="tabular-nums">{money(plan.remaining)}</strong>. {plan.status === "late" ? "La fecha para ahorrar ya pasó." : "Pongan una fecha y sale cuánto guardar por mes."}
              </p>
            )}
            <div>
              <Bar percent={Math.min(100, Math.floor((saved / goal) * 100))} color={accent} label="Tu ahorro" />
              <p className="mt-1.5 text-[14px] text-muted-foreground tabular-nums">
                Llevás {money(saved)} de {money(goal)}
              </p>
            </div>
          </>
        )}
        <form onSubmit={save} className="flex flex-col gap-3">
          <Labeled label="Cuánto llevás, en colones" hint="Solo lo ves vos">
            <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} placeholder="0" className={field} />
          </Labeled>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button disabled={busy} className={pillButton}>
            {busy ? "Guardando…" : "Anotar"}
          </button>
        </form>
        <div className="border-t border-border pt-4">
          <h3 className="mb-2 font-semibold">El grupo</h3>
          {progress === null ? (
            <p className="text-[14px] text-muted-foreground">El avance de todos aparece cuando al menos 3 personas anotan su ahorro. Con menos, se podría adivinar lo de alguien.</p>
          ) : (
            <>
              <p className="mb-2">{progress === 100 ? "¡Ya tienen todo!" : progress === 0 ? "Van empezando" : `Vamos ${progress} %`}</p>
              <Bar percent={progress} label="Ahorro del grupo" />
              <p className="mt-1.5 text-[14px] text-muted-foreground">Aproximado. Cambia una vez al día.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
