"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Clock, Copy, MapPin, MessageCircle, Users } from "lucide-react";
import type { Group } from "@/modules/groups/domain/group";
import { ShareInvite } from "@/modules/groups/presentation/share-invite";
import type { Profile } from "@/modules/profile/domain/profile";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { eventVisibilityLabels, formatTime, rsvpChoices, rsvpLabels, type CalendarEvent, type RsvpStatus } from "../domain/event";
import { answerOf, dayLabel, goingTo, isOver, lineup, monthLabel, planLink, whatsappLink } from "../domain/plan";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";
import { PlanLineup } from "./plan-lineup";
import { useMembers } from "./use-members";

const list = new Intl.ListFormat("es", { type: "conjunction" });
const nameOf = (p: Profile | undefined) => p?.displayName || p?.handle || "…";

function ShareButtons({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <a href={whatsappLink(location.origin, id)} target="_blank" rel="noopener noreferrer" className={`${ghostButton}`}>
        <MessageCircle className="size-4" /> WhatsApp
      </a>
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(planLink(location.origin, id));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className={`${ghostButton}`}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar enlace"}
      </button>
    </>
  );
}

/** Un plan con quién va y mi respuesta. `full` muestra además los detalles y los botones para compartir. `max`: barras de personas. */
export function PlanCard({
  event,
  me,
  groups,
  timeZone,
  onChanged,
  full = false,
  max = 8,
}: {
  event: CalendarEvent;
  me: string;
  groups: Group[];
  timeZone: string;
  onChanged: () => void;
  full?: boolean;
  max?: number;
}) {
  const now = new Date();
  const over = isOver(event, now, timeZone);
  const members = useMembers(over ? null : event.groupId);
  const people = lineup(event, me, members, max);
  const profiles = useProfiles([event.owner, ...people.going, ...people.pending]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mine = answerOf(event, me);
  const group = groups.find((g) => g.id === event.groupId);
  const audience = group ? group.name : eventVisibilityLabels[event.visibility];
  const date = toLocalDate(event.startsAt, timeZone);
  const start = event.allDay ? "Todo el día" : formatTime(event.startsAt, timeZone);
  const count = goingTo(event).length;
  const names = [...people.pending.map((id) => (id === me ? "vos" : nameOf(profiles.get(id)))), ...(people.morePending ? [people.pending.length ? `${people.morePending} más` : `${people.morePending}`] : [])];
  const alone = people.pending.length + people.morePending === 1;
  const missing = names.length ? `${alone ? (people.pending[0] === me ? "Faltás" : "Falta") : "Faltan"} ${list.format(names)}.` : null;

  async function answer(s: RsvpStatus) {
    setBusy(true);
    try {
      await repo.rsvp(event.id, s);
      setError(null);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col gap-3">
      <div className={`${card} grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:items-center lg:p-8`}>
        <div className="lg:self-end">
          <p className="text-[16px] text-muted-foreground">{over ? "Ya pasó" : dayLabel(date, toLocalDate(now, timeZone))}</p>
          <h2 className="mt-0.5 text-[34px] leading-[1.12] font-semibold text-balance break-words lg:text-[50px]">
            {full ? (
              event.title
            ) : (
              <Link href={`/planes/${event.id}`} className={`rounded hover:underline ${focusRing}`}>
                {event.title}
              </Link>
            )}
          </h2>
          <p className="mt-1.5 break-words text-muted-foreground">{event.location ? `${event.location}, ${audience}` : audience}</p>
        </div>
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PlanLineup lineup={people} profiles={profiles} nameOf={(id) => (id === me ? "Vos" : nameOf(profiles.get(id)))} day={Number(date.slice(8))} month={monthLabel(date)} time={start} />
        </div>
        <div className="lg:self-start">
          <p>
            {over ? (count === 1 ? "Fue 1." : `Fueron ${count}.`) : count === 1 ? "Va 1." : `Van ${count}.`}{" "}
            {missing ? <span className="text-muted-foreground">{missing}</span> : null}
          </p>
          {over ? null : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {rsvpChoices.map((s) => (
                <button key={s} disabled={busy} aria-pressed={mine === s} onClick={() => answer(s)} className={`${mine === s ? pillButton : ghostButton} h-[50px] text-[17px]`}>
                  {rsvpLabels[s]}
                </button>
              ))}
            </div>
          )}
          {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
        </div>
      </div>

      {full ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className={`${card} p-5`}>
            {event.description ? <p className="mb-4 text-[17px] break-words whitespace-pre-line">{event.description}</p> : null}
            <ul className="flex flex-col gap-2.5">
              <li className="flex items-center gap-3">
                <Clock className="size-5 shrink-0" /> {start}
                {!event.allDay && event.endsAt ? ` – ${formatTime(event.endsAt, timeZone)}` : ""}
              </li>
              {event.location ? (
                <li className="flex items-center gap-3">
                  <MapPin className="size-5 shrink-0" /> <span className="min-w-0 break-words">{event.location}</span>
                </li>
              ) : null}
              <li className="flex items-center gap-3">
                <Users className="size-5 shrink-0" />
                <span className="min-w-0 break-words">
                  {audience}, {event.owner === me ? "lo propusiste vos" : `lo propuso ${nameOf(profiles.get(event.owner))}`}
                </span>
              </li>
            </ul>
          </div>
          {over ? null : (
            group ? (
              <div className="flex flex-wrap gap-2">
                <ShareInvite groupId={group.id} groupName={group.name} path={`/planes/${event.id}`} message="Te invito a un plan en Aret" />
              </div>
            ) : (
            <div className="grid grid-cols-2 gap-2">
              <ShareButtons id={event.id} />
            </div>
            )
          )}
        </div>
      ) : null}
    </article>
  );
}
