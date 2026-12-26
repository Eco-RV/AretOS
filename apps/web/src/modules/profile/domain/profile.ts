import { cleanLink } from "@/shared/domain/link";
import { fail, ok, type Result } from "@/shared/domain/visibility";

export type Banner = "trail" | "aurora" | "grid" | "plain";

export type Profile = {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  accent: string;
  banner: Banner;
  timezone: string;
  headline: string;
  skills: string[];
  openToWork: boolean;
  links: Record<string, string>;
};

export type GamePlatform = "pc" | "steam" | "osu" | "minecraft" | "console" | "mobile" | "other";

export const gamePlatforms: { value: GamePlatform; label: string }[] = [
  { value: "pc", label: "PC" },
  { value: "steam", label: "Steam" },
  { value: "osu", label: "osu!" },
  { value: "minecraft", label: "Minecraft" },
  { value: "console", label: "Consola" },
  { value: "mobile", label: "Móvil" },
  { value: "other", label: "Otro" },
];

export type FavoriteGame = { id: string; owner: string; name: string; platform: GamePlatform; position: number };

export const accentPresets = ["#2DD4BF", "#60A5FA", "#A78BFA", "#F472B6", "#FB923C", "#FACC15", "#4ADE80", "#F87171"];

export const banners: { value: Banner; label: string }[] = [
  { value: "trail", label: "Estela" },
  { value: "aurora", label: "Aurora" },
  { value: "grid", label: "Cuadrícula" },
  { value: "plain", label: "Liso" },
];

export type ProfileDraft = Pick<Profile, "handle" | "displayName" | "bio" | "accent" | "banner" | "headline" | "skills" | "openToWork" | "links">;

export const toDraft = (p: Profile): ProfileDraft => ({
  handle: p.handle,
  displayName: p.displayName,
  bio: p.bio,
  accent: p.accent,
  banner: p.banner,
  headline: p.headline,
  skills: p.skills,
  openToWork: p.openToWork,
  links: p.links,
});

export const linkKinds = [
  { key: "instagram", label: "Instagram", base: "https://instagram.com/" },
  { key: "x", label: "X", base: "https://x.com/" },
  { key: "github", label: "GitHub", base: "https://github.com/" },
  { key: "linkedin", label: "LinkedIn", base: "https://linkedin.com/in/" },
  { key: "web", label: "Sitio web", base: null },
] as const;

/** Acepta el usuario ("@ana") o el enlace completo, y devuelve siempre un enlace web. */
export function profileLink(key: string, value: string): Result<string> {
  const text = value.trim();
  const base = linkKinds.find((k) => k.key === key)?.base;
  return cleanLink(base && /^@?[\w.-]+$/.test(text) ? base + text.replace(/^@/, "") : text);
}

export function validateProfile(draft: ProfileDraft): Result<ProfileDraft> {
  const handle = draft.handle.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return fail("El usuario lleva 3 a 20 letras, números o _");
  if (!draft.displayName.trim()) return fail("Poné tu nombre");
  if (draft.displayName.trim().length > 60) return fail("El nombre es muy largo");
  if (draft.bio.length > 280) return fail("La bio pasa de 280 caracteres");
  if (!/^#[0-9A-Fa-f]{6}$/.test(draft.accent)) return fail("Color inválido");
  const skills = [...new Set(draft.skills.map((s) => s.trim()).filter(Boolean))].slice(0, 20);
  const links: Record<string, string> = {};
  for (const [key, value] of Object.entries(draft.links)) {
    const link = profileLink(key, value);
    if (!link.ok) return fail(`Revisá el enlace de ${linkKinds.find((k) => k.key === key)?.label ?? key}`);
    if (link.value) links[key] = link.value;
  }
  return ok({ ...draft, handle, displayName: draft.displayName.trim(), bio: draft.bio.trim(), headline: draft.headline.trim(), skills, links });
}

export function initials(p: Pick<Profile, "displayName" | "handle">): string {
  const base = p.displayName || p.handle;
  return base
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
