"use client";

import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { GroupRepository } from "../application/groups";
import type { Group, GroupKind, Member } from "../domain/group";

type Row = { id: string; name: string; kind: string; color: string; owner: string; invite_code: string };

const toGroup = (r: Row): Group => ({ id: r.id, name: r.name, kind: r.kind as GroupKind, color: r.color, owner: r.owner, inviteCode: r.invite_code });

export const supabaseGroupRepository: GroupRepository = {
  async mine() {
    const rows = unwrap(await supabase().from("groups").select("*").order("created_at")) as Row[];
    return rows.map(toGroup);
  },

  async members(groupId) {
    const rows = unwrap(await supabase().from("group_members").select("user_id, role, joined_at").eq("group_id", groupId).order("joined_at")) as {
      user_id: string;
      role: string;
      joined_at: string;
    }[];
    return rows.map((r): Member => ({ userId: r.user_id, role: r.role as Member["role"], joinedAt: r.joined_at }));
  },

  async create(d) {
    return toGroup(unwrap(await supabase().from("groups").insert(d).select().single()) as Row);
  },

  async update(id, d) {
    unwrap(await supabase().from("groups").update(d).eq("id", id));
  },

  async remove(id) {
    unwrap(await supabase().from("groups").delete().eq("id", id));
  },

  async join(code) {
    return unwrap(await supabase().rpc("join_group", { p_code: code })) as string;
  },

  async invite(groupId) {
    return unwrap(await supabase().rpc("group_invite", { p_group: groupId })) as string;
  },

  async accept(code) {
    return unwrap(await supabase().rpc("accept_invite", { p_code: code })) as string;
  },

  async removeMember(groupId, userId) {
    unwrap(await supabase().from("group_members").delete().eq("group_id", groupId).eq("user_id", userId));
  },

  async rotateCode(groupId) {
    return unwrap(await supabase().rpc("rotate_group_code", { p_group: groupId })) as string;
  },
};
