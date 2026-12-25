"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Clock, Copy, MapPin, MessageCircle, Users } from "lucide-react";
import type { Group } from "@/modules/groups/domain/group";
import type { Profile } from "@/modules/profile/domain/profile";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { toLocalDate } from "@/shared/domain/local-date";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, focusRing, ghostButton } from "@/shared/presentation/app-shell";
import { eventVisibilityLabels, formatTime, rsvpChoices, rsvpLabels, type CalendarEvent, type RsvpStatus } from "../domain/event";
import { answerOf, dayLabel, goingTo, isOver, planLink, whatsappLink } from "../domain/plan";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";

const list = new Intl.ListFormat("es", { type: "conjunction" });
const nameOf = (p: Profile | undefined) => p?.displayName || p?.handle || "…";

function ShareButtons({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <a href={whatsappLink(location.origin, id)} target="_blank" rel="noopener noreferrer" className={`${ghostButton} h-9 text-[14px]`}>
        <MessageCircle className="size-4" /> WhatsApp
      </a>
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(planLink(location.origin, id));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className={`${ghostButton} h-9 text-[14px]`}
      >
        {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar enlace"}
      </button>
    </>
  );
}

/** Un plan con quién va y mi respuesta. `full` muestra además los detalles y los botones para compartir. */
export function PlanCard({
  event,
  me,
  groups,
  timeZone,
  onChanged,
  full = false,
}: {
  event: CalendarEvent;
  me: string;
  groups: Group[];
  timeZone: string;
  onChanged: () => void;
  full?: boolean;
}) {
  const going = goingTo(event);
  const profiles = useProfiles([event.owner, ...going]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = new Date();
  const mine = answerOf(event, me);
  const over = isOver(event, now, timeZone);
  const group = groups.find((g) => g.id === event.groupId);
  const color = group?.color ?? "var(--brand)";
  const date = toLocalDate(event.startsAt, timeZone);
  const month = new Date(`${date}T12:00:00Z`).toLocaleDateString("es-CR", { month: "short", timeZone: "UTC" }).replace(".", "");
  const time = event.allDay ? "Todo el día" : `${formatTime(event.startsAt, timeZone)}${event.endsAt ? ` – ${formatTime(event.endsAt, timeZone)}` : ""}`;
  const names = going.slice(0, full ? going.length : 3).map((id) => (id === me ? "vos" : nameOf(profiles.get(id))));
  const rest = going.length - names.length;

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
    <article className={`${card} p-5 sm:p-6`}>
      <div className="flex gap-4 sm:gap-5">
        <div
          aria-hidden
          className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl"
          style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}
        >
          <span className="text-2xl leading-none font-semibold">{Number(date.slice(8))}</span>
          <span className="mt-1 text-[12px] uppercase">{month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-brand">{over ? "Ya pasó" : dayLabel(date, toLocalDate(now, timeZone))}</p>
          <h2 className="mt-0.5 text-xl leading-tight font-semibold tracking-tight break-words sm:text-2xl">
            {full ? (
              event.title
            ) : (
              <Link href={`/planes/${event.id}`} className={`rounded hover:underline ${focusRing}`}>
                {event.title}
              </Link>
            )}
          </h2>
          <ul className="mt-2 flex flex-col gap-1 text-[14px] text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <Clock className="size-4 shrink-0" /> {time}
            </li>
            {event.location ? (
              <li className="flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0" /> <span className="min-w-0 break-words">{event.location}</span>
              </li>
            ) : null}
            {full ? (
              <li className="flex items-center gap-1.5">
                <Users className="size-4 shrink-0" /> {group ? group.name : eventVisibilityLabels[event.visibility]} · lo propuso{" "}
                {event.owner === me ? "vos" : nameOf(profiles.get(event.owner))}
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      {full && event.description ? <p className="mt-4 text-[15px] break-words whitespace-pre-line">{event.description}</p> : null}

      <div className="mt-5 flex items-center gap-3">
        {going.length ? (
          <div className="flex -space-x-2" aria-hidden>
            {going.slice(0, 5).map((id) => (
              <Avatar key={id} profile={profiles.get(id)} size="sm" className="ring-2 ring-card" />
            ))}
          </div>
        ) : null}
        <p className="min-w-0 text-[14px] text-muted-foreground">
          {going.length === 0 ? "Todavía no va nadie" : `${going.length === 1 && going[0] !== me ? "Va" : going.length === 1 ? "Solo vas" : "Van"} ${list.format(rest > 0 ? [...names, `${rest} más`] : names)}`}
        </p>
      </div>

      {!over || full ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          {over
            ? null
            : rsvpChoices.map((s) => (
                <button key={s} disabled={busy} aria-pressed={mine === s} onClick={() => answer(s)} className={`${chip} px-4 font-medium`}>
                  {rsvpLabels[s]}
                </button>
              ))}
          {full && !over ? <ShareButtons id={event.id} /> : null}
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
    </article>
  );
}
