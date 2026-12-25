"use client";

import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { CommentRepository } from "../application/feed";
import type { Comment } from "../domain/activity";

const COLUMNS = "id, author, body, created_at";
type Row = { id: string; author: string; body: string; created_at: string };

const toComment = (r: Row): Comment => ({ id: r.id, author: r.author, body: r.body, createdAt: r.created_at });

export const supabaseComments: CommentRepository = {
  async of(activityId) {
    const rows = unwrap(await supabase().from("comments").select(COLUMNS).eq("activity_id", activityId).order("created_at")) as Row[];
    return rows.map(toComment);
  },

  async add(activityId, body) {
    return toComment(unwrap(await supabase().from("comments").insert({ activity_id: activityId, body }).select(COLUMNS).single()) as Row);
  },

  async remove(id) {
    unwrap(await supabase().from("comments").delete().eq("id", id));
  },
};
