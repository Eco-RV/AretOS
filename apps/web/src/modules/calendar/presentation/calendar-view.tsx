"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/modules/auth/presentation/session";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { addDays, addMonths, monthGrid, startOfMonth, toLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, field, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { saveEvent } from "../application/calendar";
import {
  eventsOn,
  eventVisibilityLabels,
  formatTime,
  rsvpLabels,
  zonedInstant,
  type CalendarEvent,
  type EventVisibility,
  type RsvpStatus,
} from "../domain/event";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";

const weekdays = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function EventDialog({
  open,
  date,
  groups,
  timeZone,
  onClose,
  onSaved,
}: {
  open: boolean;
  date: LocalDate;
  groups: Group[];
  timeZone: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState("");
  const [day, setDay] = useState<string>(date);
  const [start, setStart] = useState("19:00");
  const [end, setEnd] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<EventVisibility>(groups.length ? "group" : "private");
  const [groupId, setGroupId] = useState<string>(groups[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [lastDate, setLastDate] = useState(date);
  if (open && lastDate !== date) {
    setLastDate(date);
    setDay(date);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const d = day as LocalDate;
    const r = await saveEvent(
      repo,
      {
        title,
        description,
        location,
        allDay,
        startsAt: zonedInstant(d, allDay ? "00:00" : start, timeZone),
        endsAt: allDay ? null : end ? zonedInstant(d, end, timeZone) : null,
        visibility,
        groupId: groupId || null,
      },
      null,
    );
    if (!r.ok) return setError(r.error);
    setTitle("");
    setLocation("");
    setDescription("");
    setError(null);
    onSaved();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Nuevo evento</DialogTitle>
          <DialogDescription>Compartilo con tu familia o tus amigos, o dejalo solo para vos.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Cena de Navidad" className={field} aria-label="Título" maxLength={100} />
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
                .filter((v) => v !== "group" || groups.length > 0)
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
          <button className={`${pillButton} justify-center`}>Guardar evento</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EventItem({ event, me, groups, timeZone, onChanged }: { event: CalendarEvent; me: string; groups: Group[]; timeZone: string; onChanged: () => void }) {
  const profiles = useProfiles([event.owner, ...event.rsvps.map((r) => r.userId)]);
  const owner = profiles.get(event.owner);
  const group = groups.find((g) => g.id === event.groupId);
  const mine = event.rsvps.find((r) => r.userId === me)?.status ?? null;
  const going = event.rsvps.filter((r) => r.status === "going");

  async function answer(s: RsvpStatus) {
    await repo.rsvp(event.id, mine === s ? null : s);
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
            {going.length ? <span className="text-[13px] text-muted-foreground">· {going.length} van</span> : null}
          </div>
          {event.visibility !== "private" ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(rsvpLabels) as RsvpStatus[]).map((s) => (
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
  const [groups, setGroups] = useState<Group[]>([]);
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
    supabaseGroupRepository.mine().then(setGroups);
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
        {groups.map((g) => (
          <button key={g.id} aria-pressed={filter === g.id} onClick={() => setFilter(g.id)} className={chip}>
            <span className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: g.color }} />
            {g.name}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className={`${card} p-3 sm:p-5`} aria-label="Mes">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold capitalize">{monthLabel}</h2>
            <div className="flex gap-1">
              <button aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))} className={`${ghostButton} size-9 justify-center px-0`}>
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
              <button aria-label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))} className={`${ghostButton} size-9 justify-center px-0`}>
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
                    className={`flex size-7 items-center justify-center rounded-full text-[13px] ${d === today ? "bg-brand font-semibold text-black" : ""}`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  <span className="hidden w-full flex-col gap-0.5 sm:flex">
                    {evs.slice(0, 2).map((e) => (
                      <span
                        key={e.id}
                        className="truncate rounded px-1 text-[11px]"
                        style={{ background: `color-mix(in oklab, ${groups.find((g) => g.id === e.groupId)?.color ?? "var(--brand)"} 25%, transparent)` }}
                      >
                        {e.title}
                      </span>
                    ))}
                    {evs.length > 2 ? <span className="text-[11px] text-muted-foreground">+{evs.length - 2}</span> : null}
                  </span>
                  {evs.length ? (
                    <span className="flex gap-0.5 sm:hidden">
                      {evs.slice(0, 3).map((e) => (
                        <span key={e.id} className="size-1.5 rounded-full" style={{ background: groups.find((g) => g.id === e.groupId)?.color ?? "var(--brand)" }} />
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
            <h2 className="font-semibold capitalize">{selectedLabel}</h2>
            <button aria-label="Nuevo evento este día" onClick={() => setOpen(true)} className={`rounded-full p-2 hover:bg-accent ${focusRing}`}>
              <Plus className="size-4" />
            </button>
          </div>
          {dayEvents.length === 0 ? (
            <p className="px-5 py-10 text-center text-[14px] text-muted-foreground">Nada este día.</p>
          ) : (
            <ul>
              {dayEvents.map((e) => (
                <EventItem key={e.id} event={e} me={userId} groups={groups} timeZone={tz} onChanged={reload} />
              ))}
            </ul>
          )}
        </aside>
      </div>

      <EventDialog open={open} date={selected} groups={groups} timeZone={tz} onClose={() => setOpen(false)} onSaved={reload} />
    </>
  );
}
