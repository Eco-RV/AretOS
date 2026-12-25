"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Plus, Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { addDays, addMonths, monthGrid, startOfMonth, toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import {
  eventsOn,
  eventVisibilityLabels,
  formatTime,
  rsvpChoices,
  rsvpLabels,
  zonedInstant,
  type CalendarEvent,
  type RsvpStatus,
} from "../domain/event";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";
import { answerOf, goingTo } from "../domain/plan";
import { EventDialog } from "./event-dialog";

const weekdays = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function EventItem({ event, me, groups, timeZone, onChanged }: { event: CalendarEvent; me: string; groups: Group[]; timeZone: string; onChanged: () => void }) {
  const profiles = useProfiles([event.owner, ...event.rsvps.map((r) => r.userId)]);
  const owner = profiles.get(event.owner);
  const group = groups.find((g) => g.id === event.groupId);
  const mine = answerOf(event, me);
  const going = goingTo(event);

  async function answer(s: RsvpStatus) {
    await repo.rsvp(event.id, s);
    onChanged();
  }

  return (
    <li className="border-b border-border/60 px-5 py-4 last:border-b-0">
      <div className="flex items-start gap-3">
        <span className="mt-1 h-10 w-1 shrink-0 rounded-full" style={{ background: group?.color ?? "var(--brand)" }} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{event.title}</p>
          <p className="text-[13px] text-muted-foreground">
            {event.allDay ? "Todo el día" : `${formatTime(event.startsAt, timeZone)}${event.endsAt ? ` – ${formatTime(event.endsAt, timeZone)}` : ""}`}
            {" · "}
            {group ? group.name : eventVisibilityLabels[event.visibility]}
          </p>
          {event.location ? (
            <p className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground">
              <MapPin className="size-3.5" /> {event.location}
            </p>
          ) : null}
          {event.description ? <p className="mt-2 text-[14px] whitespace-pre-line">{event.description}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Avatar profile={owner} size="sm" />
            <span className="text-[13px] text-muted-foreground">{event.owner === me ? "Tu evento" : `De ${owner?.displayName || owner?.handle || "…"}`}</span>
            {event.visibility !== "private" && going.length ? <span className="text-[13px] text-muted-foreground">· {going.length === 1 ? "va 1" : `van ${going.length}`}</span> : null}
          </div>
          {event.visibility !== "private" ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {rsvpChoices.map((s) => (
                <button key={s} aria-pressed={mine === s} onClick={() => answer(s)} className={`${chip} py-1 text-[13px]`}>
                  {rsvpLabels[s]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {event.owner === me ? (
          <button
            aria-label={`Borrar ${event.title}`}
            onClick={async () => {
              if (!confirm(`¿Borrar “${event.title}”?`)) return;
              await repo.remove(event.id);
              onChanged();
            }}
            className={`rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}
          >
            <Trash2 className="size-4" />
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function CalendarView() {
  const { userId, profile } = useSession();
  const tz = profile.timezone;
  const today = toLocalDate(new Date(), tz);
  const [month, setMonth] = useState<LocalDate>(startOfMonth(today));
  const [selected, setSelected] = useState<LocalDate>(today);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [filter, setFilter] = useState<string | "all" | "mine">("all");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grid = useMemo(() => monthGrid(month), [month]);

  const reload = useCallback(async () => {
    try {
      const from = zonedInstant(grid[0][0], "00:00", tz);
      const to = zonedInstant(addDays(grid[grid.length - 1][6], 1), "00:00", tz);
      setEvents(await repo.between(from, to));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [grid, tz]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    reload();
  }, [reload]);
  useEffect(() => {
    supabaseGroupRepository.mine().then(setGroups, () => setGroups([]));
  }, []);

  const visible = events.filter((e) => (filter === "all" ? true : filter === "mine" ? e.owner === userId : e.groupId === filter));
  const dayEvents = eventsOn(visible, selected, tz);
  const monthLabel = new Date(`${month}T12:00:00Z`).toLocaleDateString("es-CR", { month: "long", year: "numeric", timeZone: "UTC" });
  const selectedLabel = new Date(`${selected}T12:00:00Z`).toLocaleDateString("es-CR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <>
      <PageHeader
        title="Calendario"
        subtitle="Lo tuyo y lo de tu gente, en un solo lugar."
        action={
          <button className={pillButton} onClick={() => setOpen(true)}>
            <Plus className="size-[18px]" /> Nuevo evento
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2" aria-label="Filtrar">
        <button aria-pressed={filter === "all"} onClick={() => setFilter("all")} className={chip}>
          Todo
        </button>
        <button aria-pressed={filter === "mine"} onClick={() => setFilter("mine")} className={chip}>
          Míos
        </button>
        {(groups ?? []).map((g) => (
          <button key={g.id} aria-pressed={filter === g.id} onClick={() => setFilter(g.id)} className={chip}>
            <span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: g.color }} />
            {g.name}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className={`${card} p-3 sm:p-5`} aria-label="Mes">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold first-letter:uppercase">{monthLabel}</h2>
            <div className="flex gap-1">
              <button aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))} className={`${ghostButton} w-11 px-0!`}>
                <ChevronLeft className="size-4" />
              </button>
              <button
                onClick={() => {
                  setMonth(startOfMonth(today));
                  setSelected(today);
                }}
                className={`${ghostButton} h-9 text-[14px]`}
              >
                Hoy
              </button>
              <button aria-label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))} className={`${ghostButton} w-11 px-0!`}>
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[12px] text-muted-foreground">
            {weekdays.map((w) => (
              <div key={w} className="py-2">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.flat().map((d) => {
              const evs = eventsOn(visible, d, tz);
              const inMonth = d.slice(0, 7) === month.slice(0, 7);
              const isSel = d === selected;
              return (
                <button
                  key={d}
                  onClick={() => setSelected(d)}
                  aria-pressed={isSel}
                  aria-label={`${d}, ${evs.length} eventos`}
                  className={`flex min-h-16 flex-col items-start gap-1 rounded-xl p-1.5 text-left transition-colors sm:min-h-24 sm:p-2 ${focusRing} ${
                    isSel ? "bg-brand/15 ring-1 ring-brand/60" : "hover:bg-accent"
                  } ${inMonth ? "" : "opacity-40"}`}
                >
                  <span
                    className={`flex size-7 items-center justify-center rounded-full text-[13px] ${d === today ? "bg-brand font-semibold text-primary-foreground" : ""}`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  <span className="hidden w-full flex-col gap-0.5 sm:flex">
                    {evs.slice(0, 2).map((e) => (
                      <span
                        key={e.id}
                        className="truncate rounded px-1 text-[11px]"
                        style={{ background: `color-mix(in oklab, ${groups?.find((g) => g.id === e.groupId)?.color ?? "var(--brand)"} 25%, transparent)` }}
                      >
                        {e.title}
                      </span>
                    ))}
                    {evs.length > 2 ? <span className="text-[11px] text-muted-foreground">+{evs.length - 2}</span> : null}
                  </span>
                  {evs.length ? (
                    <span className="flex gap-0.5 sm:hidden">
                      {evs.slice(0, 3).map((e) => (
                        <span key={e.id} className="size-1.5 rounded-full" style={{ background: groups?.find((g) => g.id === e.groupId)?.color ?? "var(--brand)" }} />
                      ))}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
        </section>

        <aside className={`${card} overflow-hidden lg:sticky lg:top-24`} aria-label="Día seleccionado">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="font-semibold first-letter:uppercase">{selectedLabel}</h2>
            <button aria-label="Nuevo evento este día" onClick={() => setOpen(true)} className={`rounded-full p-2 hover:bg-accent ${focusRing}`}>
              <Plus className="size-4" />
            </button>
          </div>
          {dayEvents.length === 0 ? (
            <p className="px-5 py-10 text-center text-[14px] text-muted-foreground">Nada este día.</p>
          ) : (
            <ul>
              {dayEvents.map((e) => (
                <EventItem key={e.id} event={e} me={userId} groups={groups ?? []} timeZone={tz} onChanged={reload} />
              ))}
            </ul>
          )}
        </aside>
      </div>

      {open && groups ? <EventDialog date={selected} groups={groups} timeZone={tz} onClose={() => setOpen(false)} onSaved={reload} /> : null}
    </>
  );
}
