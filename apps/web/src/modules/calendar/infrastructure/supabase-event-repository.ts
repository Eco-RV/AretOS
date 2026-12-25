"use client";

import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { EventRepository } from "../application/calendar";
import type { CalendarEvent, EventDraft, EventVisibility, RsvpStatus } from "../domain/event";

type Row = {
  id: string;
  owner: string;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  visibility: string;
  group_id: string | null;
  event_rsvps: { user_id: string; status: string }[];
};

const COLUMNS = "*, event_rsvps(user_id, status)";

const toEvent = (r: Row): CalendarEvent => ({
  id: r.id,
  owner: r.owner,
  title: r.title,
  description: r.description,
  location: r.location,
  startsAt: new Date(r.starts_at),
  endsAt: r.ends_at ? new Date(r.ends_at) : null,
  allDay: r.all_day,
  visibility: r.visibility as EventVisibility,
  groupId: r.group_id,
  rsvps: (r.event_rsvps ?? []).map((x) => ({ userId: x.user_id, status: x.status as RsvpStatus })),
});

const toRow = (d: EventDraft) => ({
  title: d.title,
  description: d.description,
  location: d.location,
  starts_at: d.startsAt.toISOString(),
  ends_at: d.endsAt?.toISOString() ?? null,
  all_day: d.allDay,
  visibility: d.visibility,
  group_id: d.groupId,
});

export const supabaseEventRepository: EventRepository = {
  async between(from, to) {
    // Trae lo que empieza en el rango o lo que empezó antes y sigue abierto.
    const rows = unwrap(
      await supabase()
        .from("events")
        .select(COLUMNS)
        .lte("starts_at", to.toISOString())
        .or(`starts_at.gte.${from.toISOString()},ends_at.gte.${from.toISOString()}`)
        .order("starts_at"),
    ) as Row[];
    return rows.map(toEvent);
  },

  async sharedSince(since) {
    const rows = unwrap(
      await supabase()
        .from("events")
        .select(COLUMNS)
        .neq("visibility", "private")
        .or(`starts_at.gte.${since.toISOString()},ends_at.gte.${since.toISOString()}`)
        .order("starts_at")
        .limit(100),
    ) as Row[];
    return rows.map(toEvent);
  },

  async byId(id) {
    const row = unwrap(await supabase().from("events").select(COLUMNS).eq("id", id).maybeSingle()) as Row | null;
    return row ? toEvent(row) : null;
  },

  async create(d) {
    return (unwrap(await supabase().from("events").insert(toRow(d)).select("id").single()) as { id: string }).id;
  },

  async update(id, d) {
    unwrap(await supabase().from("events").update(toRow(d)).eq("id", id));
  },

  async remove(id) {
    unwrap(await supabase().from("events").delete().eq("id", id));
  },

  async rsvp(eventId, status) {
    const client = supabase();
    const { data } = await client.auth.getUser();
    const userId = data.user?.id;
    if (!userId) throw new Error("Sin sesión");
    if (status === null) {
      unwrap(await client.from("event_rsvps").delete().eq("event_id", eventId).eq("user_id", userId));
    } else {
      unwrap(await client.from("event_rsvps").upsert({ event_id: eventId, user_id: userId, status, updated_at: new Date().toISOString() }));
    }
  },
};
