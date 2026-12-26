"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, LogOut, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/modules/auth/presentation/session";
import { supabaseAuth } from "@/modules/auth/infrastructure/supabase-auth";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, field, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { accentPresets, banners, gamePlatforms, validateProfile, type FavoriteGame, type GamePlatform, type ProfileDraft } from "../domain/profile";
import { profileRepository } from "../infrastructure/supabase-profile-repository";
import { bannerStyle } from "./profile-view";
import { forgetProfile } from "./use-profiles";

const linkKeys = ["github", "linkedin", "x", "instagram", "web"] as const;

type Invite = { code: string; note: string; uses: number; maxUses: number; expiresAt: string };

function Invites() {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [note, setNote] = useState("");
  const [uses, setUses] = useState(1);
  const [copied, setCopied] = useState<string | null>(null);
  const reload = () => profileRepository.myInvites().then(setInvites);
  useEffect(() => {
    reload();
  }, []);

  return (
    <section className={`${card} p-5`} aria-labelledby="inv">
      <h2 id="inv" className="font-semibold">
        Invitaciones
      </h2>
      <p className="mt-1 text-[14px] text-muted-foreground">Aret es cerrada: solo entra quien tenga un código tuyo. Vencen en 14 días.</p>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          await profileRepository.createInvite(uses, note.trim());
          setNote("");
          reload();
        }}
      >
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Para quién (opcional)" className={`${field} flex-1`} maxLength={80} />
        <select value={uses} onChange={(e) => setUses(Number(e.target.value))} className={`${field} w-auto`} aria-label="Usos">
          {[1, 3, 5, 10].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "uso" : "usos"}
            </option>
          ))}
        </select>
        <button className={pillButton}>
          <Plus className="size-4" /> Crear
        </button>
      </form>
      {invites.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {invites.map((i) => {
            const expired = new Date(i.expiresAt) < new Date() || i.uses >= i.maxUses;
            const link = typeof window !== "undefined" ? `${location.origin}/entrar?invitacion=${i.code}` : "";
            return (
              <li key={i.code} className={`flex items-center gap-3 rounded-xl bg-secondary px-3 py-2 ${expired ? "opacity-50" : ""}`}>
                <code className="font-mono tracking-wider">{i.code}</code>
                <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                  {i.note || "—"} · {i.uses}/{i.maxUses}
                </span>
                {!expired ? (
                  <button
                    aria-label="Copiar enlace de invitación"
                    onClick={async () => {
                      await navigator.clipboard.writeText(link);
                      setCopied(i.code);
                      setTimeout(() => setCopied(null), 1500);
                    }}
                    className={`rounded-full p-1.5 hover:bg-accent ${focusRing}`}
                  >
                    {copied === i.code ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />}
                  </button>
                ) : (
                  <span className="text-[12px]">vencida</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

function Games({ owner }: { owner: string }) {
  const [games, setGames] = useState<FavoriteGame[]>([]);
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState<GamePlatform>("pc");
  const reload = () => profileRepository.games(owner).then(setGames);
  useEffect(() => {
    profileRepository.games(owner).then(setGames);
  }, [owner]);

  return (
    <section className={`${card} p-5`} aria-labelledby="games">
      <h2 id="games" className="font-semibold">
        Juegos favoritos
      </h2>
      <p className="mt-1 text-[14px] text-muted-foreground">Pronto: conectar Steam, osu! y Minecraft para traerlos solos.</p>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await profileRepository.addGame(name, platform, games.length);
          setName("");
          reload();
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Minecraft" className={`${field} flex-1`} maxLength={80} aria-label="Juego" />
        <select value={platform} onChange={(e) => setPlatform(e.target.value as GamePlatform)} className={`${field} w-auto`} aria-label="Plataforma">
          {gamePlatforms.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <button className={ghostButton}>
          <Plus className="size-4" /> Agregar
        </button>
      </form>
      <ul className="mt-3 flex flex-wrap gap-2">
        {games.map((g) => (
          <li key={g.id} className="flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-[14px]">
            {g.name}
            <button
              aria-label={`Quitar ${g.name}`}
              onClick={async () => {
                await profileRepository.removeGame(g.id);
                reload();
              }}
              className={`rounded-full p-1 hover:bg-accent ${focusRing}`}
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SettingsView() {
  const { userId, email, profile, refreshProfile } = useSession();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [d, setD] = useState<ProfileDraft>({
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    accent: profile.accent,
    banner: profile.banner,
    headline: profile.headline,
    skills: profile.skills,
    openToWork: profile.openToWork,
    links: profile.links,
  });
  const [skills, setSkills] = useState(profile.skills.join(", "));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = validateProfile({ ...d, skills: skills.split(",") });
    if (!v.ok) return setMsg({ ok: false, text: v.error });
    setBusy(true);
    try {
      await profileRepository.update(userId, v.value);
      forgetProfile(userId);
      await refreshProfile();
      setMsg({ ok: true, text: "Perfil guardado." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "La imagen pasa de 2 MB." });
    try {
      await profileRepository.uploadAvatar(userId, file);
      forgetProfile(userId);
      await refreshProfile();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <>
      <PageHeader title="Tu perfil" subtitle={<>Así te ven en Aret. <Link href={`/u/${profile.handle}`} className="font-medium text-foreground underline underline-offset-4">Ver perfil</Link></>} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form onSubmit={save} className={`${card} overflow-hidden`}>
          <div className="h-28" style={bannerStyle(d.banner, d.accent)} />
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="-mt-14 flex items-end gap-4">
              <button type="button" onClick={() => fileRef.current?.click()} className={`rounded-full ${focusRing}`} aria-label="Cambiar foto">
                <Avatar profile={{ ...profile, accent: d.accent }} size="lg" className="ring-4 ring-card" />
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => upload(e.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()} className={`${ghostButton} h-9 text-[14px]`}>
                Cambiar foto
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm font-medium">
                Nombre
                <input value={d.displayName} onChange={(e) => set("displayName", e.target.value)} className={field} maxLength={60} />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Usuario
                <input value={d.handle} onChange={(e) => set("handle", e.target.value.toLowerCase())} className={field} maxLength={20} />
              </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Bio
              <textarea value={d.bio} onChange={(e) => set("bio", e.target.value)} className={`${field} h-24 py-2`} maxLength={280} />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">Tu color en Aret</legend>
              <div className="flex flex-wrap items-center gap-2">
                {accentPresets.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={d.accent.toUpperCase() === c}
                    aria-label={c}
                    onClick={() => set("accent", c)}
                    className={`size-8 rounded-full ring-offset-2 ring-offset-card aria-checked:ring-2 aria-checked:ring-foreground ${focusRing}`}
                    style={{ background: c }}
                  />
                ))}
                <input type="color" value={d.accent} onChange={(e) => set("accent", e.target.value.toUpperCase())} className="size-8 cursor-pointer rounded-full bg-transparent" aria-label="Color personalizado" />
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Portada</legend>
              <div className="flex flex-wrap gap-2">
                {banners.map((b) => (
                  <button key={b.value} type="button" aria-pressed={d.banner === b.value} onClick={() => set("banner", b.value)} className={chip}>
                    {b.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-medium">Enlaces</legend>
              {linkKeys.map((k) => (
                <input
                  key={k}
                  value={d.links[k] ?? ""}
                  onChange={(e) => set("links", { ...d.links, [k]: e.target.value })}
                  placeholder={k === "web" ? "tu-sitio.com" : `${k}.com/tu-usuario`}
                  aria-label={k}
                  className={field}
                />
              ))}
            </fieldset>

            <details className="rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">Perfil profesional (opcional)</summary>
              <div className="mt-4 flex flex-col gap-4">
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Titular
                  <input value={d.headline} onChange={(e) => set("headline", e.target.value)} placeholder="Ej. Dev full-stack · IA" className={field} maxLength={120} />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Habilidades (separadas por coma)
                  <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="TypeScript, Rust, Diseño" className={field} />
                </label>
                <label className="flex items-center gap-2 text-[14px]">
                  <input type="checkbox" checked={d.openToWork} onChange={(e) => set("openToWork", e.target.checked)} className="size-4 accent-[var(--brand)]" />
                  Abierto a oportunidades: no se muestra en tu perfil, pero otros miembros de Aret pueden leerlo. Servirá para la búsqueda de talento.
                </label>
              </div>
            </details>

            {msg ? (
              <p role="status" className={`text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}>
                {msg.text}
              </p>
            ) : null}
            <div className="flex justify-end">
              <button disabled={busy} className={pillButton}>
                {busy ? "Guardando…" : "Guardar perfil"}
              </button>
            </div>
          </div>
        </form>

        <div className="flex flex-col gap-4">
          <Games owner={userId} />
          <Invites />
          <section className={`${card} flex items-center justify-between gap-3 p-5`}>
            <div className="min-w-0">
              <p className="text-[14px] text-muted-foreground">Sesión</p>
              <p className="truncate text-[15px]">{email}</p>
            </div>
            <button
              className={ghostButton}
              onClick={async () => {
                await supabaseAuth.signOut();
                router.replace("/entrar");
              }}
            >
              <LogOut className="size-4" /> Salir
            </button>
          </section>
          <Link href="/metas" className="px-1 text-[13px] text-muted-foreground hover:text-foreground">
            Metas →
          </Link>
          <Link href="/habitos" className="px-1 text-[13px] text-muted-foreground hover:text-foreground">
            Hábitos y rachas →
          </Link>
          <Link href="/labs" className="px-1 text-[13px] text-muted-foreground hover:text-foreground">
            Labs: Mi semana, retos en Stellar y tarjeta →
          </Link>
        </div>
      </div>
    </>
  );
}
