"use client";

import type { LocalDate } from "@/shared/domain/local-date";
import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { TripRepository } from "../application/trips";
import type { Cost, CostDraft } from "../domain/estimate";
import type { Idea, IdeaStatus } from "../domain/itinerary";
import type { Trip, TripAnswer, TripDraft } from "../domain/trip";

type TripRow = {
  id: string;
  group_id: string;
  owner: string;
  destination: string;
  description: string;
  starts_on: string | null;
  ends_on: string | null;
  save_by: string | null;
  people: number;
  usd_rate: number | null;
  trip_members: { user_id: string; status: string }[];
};
const TRIP = "*, trip_members(user_id, status)";

const toTrip = (r: TripRow): Trip => ({
  id: r.id,
  groupId: r.group_id,
  owner: r.owner,
  destination: r.destination,
  description: r.description,
  startsOn: r.starts_on as LocalDate | null,
  endsOn: r.ends_on as LocalDate | null,
  saveBy: r.save_by as LocalDate | null,
  people: r.people,
  usdRate: r.usd_rate === null ? null : Number(r.usd_rate),
  members: r.trip_members.map((m) => ({ userId: m.user_id, status: m.status as TripAnswer })),
});

const fromTrip = (d: TripDraft) => ({
  destination: d.destination,
  description: d.description,
  starts_on: d.startsOn,
  ends_on: d.endsOn,
  save_by: d.saveBy,
  people: d.people,
  usd_rate: d.usdRate,
});

type CostRow = { id: string; author: string; category: string; label: string; amount: number; currency: string; split: string; link: string; priced_on: string };

const fromCost = (d: CostDraft) => ({
  category: d.category,
  label: d.label,
  amount: d.amount,
  currency: d.currency,
  split: d.split,
  link: d.link,
  priced_on: d.pricedOn,
});

type IdeaRow = {
  id: string;
  author: string;
  title: string;
  link: string;
  status: string;
  day: string | null;
  position: number;
  reason: string;
  created_at: string;
  trip_idea_votes: { user_id: string }[];
};

async function place(id: string, status: IdeaStatus, more: { p_day?: string; p_reason?: string } = {}): Promise<void> {
  unwrap(await supabase().rpc("place_idea", { p_idea: id, p_status: status, ...more }));
}

export const supabaseTripRepository: TripRepository = {
  async mine() {
    return (unwrap(await supabase().from("trips").select(TRIP).order("created_at")) as TripRow[]).map(toTrip);
  },

  async byId(id) {
    const row = unwrap(await supabase().from("trips").select(TRIP).eq("id", id).maybeSingle()) as TripRow | null;
    return row ? toTrip(row) : null;
  },

  async create(d) {
    return (unwrap(await supabase().from("trips").insert({ group_id: d.groupId, ...fromTrip(d) }).select("id").single()) as { id: string }).id;
  },

  async update(id, d) {
    unwrap(await supabase().from("trips").update(fromTrip(d)).eq("id", id));
  },

  async remove(id) {
    unwrap(await supabase().from("trips").delete().eq("id", id));
  },

  async answer(id, userId, status) {
    unwrap(await supabase().from("trip_members").upsert({ trip_id: id, user_id: userId, status }));
  },

  async costs(tripId) {
    const rows = unwrap(await supabase().from("trip_costs").select("*").eq("trip_id", tripId).order("created_at")) as CostRow[];
    return rows.map(
      (r): Cost => ({
        id: r.id,
        author: r.author,
        category: r.category as Cost["category"],
        label: r.label,
        amount: Number(r.amount),
        currency: r.currency as Cost["currency"],
        split: r.split as Cost["split"],
        link: r.link,
        pricedOn: r.priced_on as LocalDate,
      }),
    );
  },

  async addCost(tripId, d) {
    unwrap(await supabase().from("trip_costs").insert({ trip_id: tripId, ...fromCost(d) }));
  },

  async updateCost(id, d) {
    unwrap(await supabase().from("trip_costs").update(fromCost(d)).eq("id", id));
  },

  async removeCost(id) {
    unwrap(await supabase().from("trip_costs").delete().eq("id", id));
  },

  async mySavings(tripId) {
    const row = unwrap(await supabase().from("trip_savings").select("saved").eq("trip_id", tripId).maybeSingle()) as { saved: number } | null;
    return Number(row?.saved ?? 0);
  },

  async saveSavings(tripId, userId, saved) {
    unwrap(await supabase().from("trip_savings").upsert({ trip_id: tripId, user_id: userId, saved }));
  },

  async groupProgress(tripId) {
    return unwrap(await supabase().rpc("trip_group_progress", { p_trip: tripId })) as number | null;
  },

  async ideas(tripId) {
    const rows = unwrap(await supabase().from("trip_ideas").select("*, trip_idea_votes(user_id)").eq("trip_id", tripId).order("created_at")) as IdeaRow[];
    return rows.map(
      (r): Idea => ({
        id: r.id,
        author: r.author,
        title: r.title,
        link: r.link,
        status: r.status as IdeaStatus,
        day: r.day as LocalDate | null,
        position: r.position,
        reason: r.reason,
        createdAt: r.created_at,
        votes: r.trip_idea_votes.map((v) => v.user_id),
      }),
    );
  },

  async addIdea(tripId, d) {
    unwrap(await supabase().from("trip_ideas").insert({ trip_id: tripId, title: d.title, link: d.link }));
  },

  async removeIdea(id) {
    unwrap(await supabase().from("trip_ideas").delete().eq("id", id));
  },

  async vote(ideaId, userId, on) {
    const votes = supabase().from("trip_idea_votes");
    unwrap(on ? await votes.insert({ idea_id: ideaId }) : await votes.delete().eq("idea_id", ideaId).eq("user_id", userId));
  },

  planIdea: (id, day) => place(id, "planned", { p_day: day }),
  proposeAgain: (id) => place(id, "proposed"),
  discardIdea: (id, reason) => place(id, "discarded", { p_reason: reason }),

  async orderIdeas(tripId, ids) {
    unwrap(await supabase().rpc("order_ideas", { p_trip: tripId, p_ids: ids }));
  },
};
