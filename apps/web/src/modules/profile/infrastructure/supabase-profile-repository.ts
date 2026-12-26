"use client";

import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { AvatarStore } from "../application/avatar";
import type { Banner, FavoriteGame, GamePlatform, Profile, ProfileDraft } from "../domain/profile";

type ProfileRow = {
  id: string;
  handle: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  accent: string;
  banner: string;
  timezone: string;
  headline: string;
  skills: string[];
  open_to_work: boolean;
  links: Record<string, string>;
};

export const toProfile = (r: ProfileRow): Profile => ({
  id: r.id,
  handle: r.handle,
  displayName: r.display_name,
  bio: r.bio,
  avatarUrl: r.avatar_url,
  accent: r.accent,
  banner: r.banner as Banner,
  timezone: r.timezone,
  headline: r.headline,
  skills: r.skills ?? [],
  openToWork: r.open_to_work,
  links: r.links ?? {},
});

export const profileRepository = {
  async byId(id: string): Promise<Profile | null> {
    const row = unwrap(await supabase().from("profiles").select("*").eq("id", id).maybeSingle());
    return row ? toProfile(row as ProfileRow) : null;
  },

  async byHandle(handle: string): Promise<Profile | null> {
    const row = unwrap(await supabase().from("profiles").select("*").eq("handle", handle.toLowerCase()).maybeSingle());
    return row ? toProfile(row as ProfileRow) : null;
  },

  async byIds(ids: string[]): Promise<Map<string, Profile>> {
    if (ids.length === 0) return new Map();
    const rows = unwrap(await supabase().from("profiles").select("*").in("id", [...new Set(ids)])) as ProfileRow[];
    return new Map(rows.map((r) => [r.id, toProfile(r)]));
  },

  async update(id: string, d: ProfileDraft): Promise<void> {
    unwrap(
      await supabase()
        .from("profiles")
        .update({
          handle: d.handle,
          display_name: d.displayName,
          bio: d.bio,
          accent: d.accent,
          banner: d.banner,
          headline: d.headline,
          skills: d.skills,
          open_to_work: d.openToWork,
          links: d.links,
        })
        .eq("id", id),
    );
  },

  async games(owner: string): Promise<FavoriteGame[]> {
    const rows = unwrap(await supabase().from("favorite_games").select("*").eq("owner", owner).order("position")) as {
      id: string;
      owner: string;
      name: string;
      platform: string;
      position: number;
    }[];
    return rows.map((r) => ({ ...r, platform: r.platform as GamePlatform }));
  },

  async addGame(name: string, platform: GamePlatform, position: number): Promise<void> {
    unwrap(await supabase().from("favorite_games").insert({ name: name.trim(), platform, position }));
  },

  async removeGame(id: string): Promise<void> {
    unwrap(await supabase().from("favorite_games").delete().eq("id", id));
  },

  async createInvite(maxUses: number, note: string): Promise<{ code: string; expiresAt: string }> {
    const row = unwrap(await supabase().rpc("create_invite", { p_max_uses: maxUses, p_days: 14, p_note: note })) as {
      code: string;
      expires_at: string;
    };
    return { code: row.code, expiresAt: row.expires_at };
  },

  async myInvites(): Promise<{ code: string; note: string; uses: number; maxUses: number; expiresAt: string; toGroup: boolean }[]> {
    const rows = unwrap(await supabase().from("invites").select("*").order("created_at", { ascending: false })) as {
      code: string;
      note: string;
      uses: number;
      max_uses: number;
      expires_at: string;
      group_id: string | null;
    }[];
    return rows.map((r) => ({ toGroup: r.group_id !== null, code: r.code, note: r.note, uses: r.uses, maxUses: r.max_uses, expiresAt: r.expires_at }));
  },
};

const avatars = () => supabase().storage.from("avatars");

export const supabaseAvatars: AvatarStore = {
  async upload(path, photo) {
    const { error } = await avatars().upload(path, photo, { contentType: "image/jpeg" });
    if (error) throw new Error("No pudimos subir la foto. Probá de nuevo.");
    return avatars().getPublicUrl(path).data.publicUrl;
  },
  async setUrl(userId, url) {
    unwrap(await supabase().from("profiles").update({ avatar_url: url }).eq("id", userId));
  },
  async remove(path) {
    const { error } = await avatars().remove([path]);
    if (error) throw new Error(error.message);
  },
};
