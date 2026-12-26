"use client";

import { useState } from "react";
import Link from "next/link";
import { arrange, monthLabel } from "@/modules/calendar/domain/plan";
import { PlanLineup } from "@/modules/calendar/presentation/plan-lineup";
import { useMembers } from "@/modules/calendar/presentation/use-members";
import type { Group } from "@/modules/groups/domain/group";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import type { LocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { answerTo, countdown, duration, goingOn, phaseOf, type Trip, type TripAnswer } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";

/** Un paseo con quién va y mi respuesta. `linked`: el destino lleva a su página. */
export function TripCard({ trip, me, groups, today, onChanged, linked = false, max = 6 }: { trip: Trip; me: string; groups: Group[]; today: LocalDate; onChanged: () => void; linked?: boolean; max?: number }) {
  const over = phaseOf(trip, today) === "past";
  const members = useMembers(trip.groupId);
  const going = goingOn(trip);
  const people = arrange(going, over ? [] : members.filter((id) => answerTo(trip, id) === null), me, max);
  const profiles = useProfiles([...people.going, ...people.pending]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = answerTo(trip, me);
  const waiting = people.pending.length + people.morePending;
  const Title = linked ? "h2" : "h1";

  async function answer(status: TripAnswer) {
    setBusy(true);
    try {
      await repo.answer(trip.id, me, status);
      setError(null);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`${card} grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:items-center lg:p-8`}>
      <div className="lg:self-end">
        <p className="text-[16px] text-muted-foreground">{countdown(trip, today)}</p>
        <Title className="mt-0.5 text-[34px] leading-[1.12] font-semibold text-balance break-words lg:text-[50px]">
          {linked ? (
            <Link href={`/paseos/${trip.id}`} className={`rounded hover:underline ${focusRing}`}>
              {trip.destination}
            </Link>
          ) : (
            trip.destination
          )}
        </Title>
        <p className="mt-1.5 break-words text-muted-foreground">{groups.find((g) => g.id === trip.groupId)?.name}</p>
        {!linked && trip.description ? <p className="mt-3 break-words whitespace-pre-line">{trip.description}</p> : null}
      </div>
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <PlanLineup
          lineup={people}
          profiles={profiles}
          nameOf={(id) => (id === me ? "Vos" : profiles.get(id)?.displayName || profiles.get(id)?.handle || "…")}
          day={trip.startsOn ? Number(trip.startsOn.slice(8)) : "?"}
          month={trip.startsOn ? monthLabel(trip.startsOn) : "Sin fecha"}
          time={duration(trip)}
        />
      </div>
      <div className="lg:self-start">
        <p>
          {over ? (going.length === 1 ? "Fue 1." : `Fueron ${going.length}.`) : going.length === 1 ? "Va 1." : `Van ${going.length}.`}{" "}
          {waiting ? <span className="text-muted-foreground">{waiting === 1 ? "Falta 1 por responder." : `Faltan ${waiting} por responder.`}</span> : null}
        </p>
        {over ? null : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["going", "no"] as const).map((s) => (
              <button key={s} type="button" disabled={busy} aria-pressed={mine === s} onClick={() => answer(s)} className={`${mine === s ? pillButton : ghostButton} h-[50px] text-[17px]`}>
                {s === "going" ? "Voy" : "No voy"}
              </button>
            ))}
          </div>
        )}
        {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
      </div>
    </article>
  );
}
