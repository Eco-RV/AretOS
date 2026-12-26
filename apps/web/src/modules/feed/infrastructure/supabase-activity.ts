"use client";

import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { ActivityPublisher } from "@/modules/daily/application/daily";
import type { ActivityItem, ActivityKind, Reaction, ReactionEmoji } from "../domain/activity";
import type { FeedRepository } from "../application/feed";
import { photoLinks } from "./photo";

export const supabaseActivity: ActivityPublisher = {
  async publish(kind, body, payload) {
    unwrap(await supabase().from("activity").insert({ kind, body, payload, visibility: "circle" }));
  },
};

type Row = { id: string; actor: string; kind: string; body: string; payload: Record<string, unknown>; visibility: string; created_at: string; photo_path?: string | null; comments: { count: number }[] };

export const supabaseFeedRepository: FeedRepository = {
  async latest(limit, before, tripId) {
    let q = supabase().from("activity").select("*, comments(count)").order("created_at", { ascending: false }).limit(limit);
    q = tripId ? q.eq("trip_id", tripId) : q.is("trip_id", null);
    if (before) q = q.lt("created_at", before);
    const rows = unwrap(await q) as Row[];
    const ids = rows.map((r) => r.id);
    const reactions = ids.length
      ? (unwrap(await supabase().from("reactions").select("activity_id, user_id, emoji").in("activity_id", ids)) as {
          activity_id: string;
          user_id: string;
          emoji: string;
        }[])
      : [];
    const links = await photoLinks(rows.flatMap((r) => (r.photo_path ? [r.photo_path] : [])));
    return rows.map(
      (r): ActivityItem => ({
        id: r.id,
        actor: r.actor,
        kind: r.kind as ActivityKind,
        body: r.body,
        payload: r.payload ?? {},
        visibility: r.visibility as ActivityItem["visibility"],
        createdAt: r.created_at,
        photo: r.photo_path ? { path: r.photo_path, url: links.get(r.photo_path) ?? null } : null,
        commentCount: r.comments[0]?.count ?? 0,
        reactions: reactions
          .filter((x) => x.activity_id === r.id)
          .map((x): Reaction => ({ userId: x.user_id, emoji: x.emoji as ReactionEmoji })),
      }),
    );
  },

  async post({ id, body, visibility, tripId, photoPath }) {
    unwrap(await supabase().from("activity").insert({ id, kind: "post", body, visibility, ...(tripId ? { trip_id: tripId } : {}), ...(photoPath ? { photo_path: photoPath } : {}) }));
  },

  async remove(id) {
    unwrap(await supabase().from("activity").delete().eq("id", id));
  },

  async react(activityId, emoji) {
    unwrap(await supabase().from("reactions").insert({ activity_id: activityId, emoji }));
  },

  async unreact(activityId, emoji, userId) {
    unwrap(await supabase().from("reactions").delete().eq("activity_id", activityId).eq("emoji", emoji).eq("user_id", userId));
  },
};
