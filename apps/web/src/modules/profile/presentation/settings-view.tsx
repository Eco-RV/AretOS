"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, LogOut, MessageCircle, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/modules/auth/presentation/session";
import { passwordPath } from "@/modules/auth/application/auth";
import { supabaseAuth } from "@/modules/auth/infrastructure/supabase-auth";
import { preparePhoto } from "@/shared/infrastructure/photo";
import { joinLink } from "@/modules/groups/domain/group";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, field, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { changeAvatar } from "../application/avatar";
import { banners, gamePlatforms, linkKinds, toDraft, validateProfile, type FavoriteGame, type GamePlatform, type ProfileDraft } from "../domain/profile";
import { profileRepository, supabaseAvatars } from "../infrastructure/supabase-profile-repository";
import { AccentPicker, PersonBar } from "./identity-fields";
import { bannerStyle } from "./profile-view";
import { forgetProfile } from "./use-profiles";

type Invite = { code: string; note: string; uses: number; maxUses: number; expiresAt: string; toGroup: boolean };

function Invites() {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [note, setNote] = useState("");
  const [uses, setUses] = useState(1);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fail = (e: unknown) => setError((e as Error).message);
  useEffect(() => {
    profileRepository.myInvites().then(setInvites, fail);
  }, []);

  return (
    <section className={`${card} p-5`} aria-labelledby="inv">
      <h2 id="inv" className="font-semibold">
        Invitaciones
      </h2>
      <p className="mt-1 text-[14px] text-muted-foreground">Aret es cerrada: solo entra quien tenga una invitación. Vencen en 14 días. Para sumar a alguien a un grupo o a un paseo, usá Invitar ahí: es un solo enlace.</p>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await profileRepository.createInvite(uses, note.trim());
            setNote("");
            setError(null);
            setInvites(await profileRepository.myInvites());
          } catch (err) {
            fail(err);
          }
        }}
      >
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Para quién (opcional)" aria-label="Para quién" className={`${field} flex-1`} maxLength={80} />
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
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
      {invites.length ? (
        <ul className="mt-4 flex flex-col gap-2">
          {invites.map((i) => {
            const expired = new Date(i.expiresAt) < new Date() || i.uses >= i.maxUses;
            const link = typeof window !== "undefined" ? (i.toGroup ? joinLink(location.origin, i.code) : `${location.origin}/entrar?invitacion=${i.code}`) : "";
            return (
              <li key={i.code} className={`flex items-center gap-3 rounded-xl bg-secondary px-3 py-2 ${expired ? "opacity-50" : ""}`}>
                <code className="font-mono tracking-wider">{i.code}</code>
                <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
                  {i.note || "—"} · {i.uses}/{i.maxUses}
                </span>
                {!expired ? (
                  <>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`Te invito a Aret, para planear paseos juntos: ${link}`)}`} target="_blank" rel="noopener noreferrer" aria-label={`Mandar la invitación ${i.code} por WhatsApp`} className={`rounded-full p-1.5 hover:bg-accent ${focusRing}`}>
                    <MessageCircle className="size-4" />
                  </a>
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
                  </>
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
  const [error, setError] = useState<string | null>(null);
  const fail = (e: unknown) => setError((e as Error).message);
  useEffect(() => {
    profileRepository.games(owner).then(setGames, fail);
  }, [owner]);

  async function run(action: () => Promise<void>) {
    try {
      await action();
      setGames(await profileRepository.games(owner));
      setError(null);
    } catch (e) {
      fail(e);
    }
  }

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
          await run(async () => {
            await profileRepository.addGame(name, platform, games.length);
            setName("");
          });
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
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
      <ul className="mt-3 flex flex-wrap gap-2">
        {games.map((g) => (
          <li key={g.id} className="flex items-center gap-1 rounded-full bg-secondary py-1 pr-1 pl-3 text-[14px]">
            {g.name}
            <button
              aria-label={`Quitar ${g.name}`}
              onClick={() => run(() => profileRepository.removeGame(g.id))}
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
  const [d, setD] = useState(() => toDraft(profile));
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
      setD(v.value);
      setSkills(v.value.skills.join(", "));
      forgetProfile(userId);
      await refreshProfile();
      setMsg({ ok: true, text: "Perfil guardado." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function setPhoto(photo: Blob | null) {
    setBusy(true);
    try {
      await changeAvatar(supabaseAvatars, userId, photo, profile.avatarUrl);
      forgetProfile(userId);
      await refreshProfile();
      setMsg({ ok: true, text: photo ? "Foto guardada." : "Foto quitada." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await setPhoto(await preparePhoto(file, { maxSide: 512, square: true }));
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  return (
    <>
      <PageHeader title="Tu perfil" subtitle={<>Así te ven en Aret. <Link href={`/u/${profile.handle}`} className="font-medium text-foreground underline underline-offset-4">Ver perfil</Link></>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form onSubmit={save} className={`${card} overflow-hidden`}>
          <div className="h-28" style={bannerStyle(d.banner, d.accent)} />
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="-mt-14 flex flex-wrap items-end gap-2">
              <Avatar profile={{ ...profile, displayName: d.displayName, accent: d.accent }} size="lg" className="mr-2 ring-4 ring-card" />
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e)} />
              <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={ghostButton}>
                {profile.avatarUrl ? "Cambiar foto" : "Poner foto"}
              </button>
              {profile.avatarUrl ? (
                <button type="button" disabled={busy} onClick={() => setPhoto(null)} className={ghostButton}>
                  Quitar
                </button>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm font-medium">
                Nombre
                <input required value={d.displayName} onChange={(e) => set("displayName", e.target.value)} className={field} maxLength={60} />
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Usuario
                <input required value={d.handle} onChange={(e) => set("handle", e.target.value.toLowerCase())} autoCapitalize="none" className={field} maxLength={20} />
              </label>
            </div>
            <AccentPicker value={d.accent} onChange={(accent) => set("accent", accent)} />
            <div>
              <p className="mb-2 text-sm font-medium">Así te ven en los paseos</p>
              <PersonBar profile={{ ...profile, handle: d.handle, displayName: d.displayName.trim(), accent: d.accent }} />
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Sobre vos
              <textarea value={d.bio} onChange={(e) => set("bio", e.target.value)} className={`${field} h-24 py-2`} maxLength={280} />
            </label>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Portada de tu perfil</legend>
              <div className="flex flex-wrap gap-2">
                {banners.map((b) => (
                  <button key={b.value} type="button" aria-pressed={d.banner === b.value} onClick={() => set("banner", b.value)} className={chip}>
                    {b.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <details className="rounded-2xl border border-border p-4">
              <summary className={`cursor-pointer rounded text-sm font-medium ${focusRing}`}>Enlaces (opcional)</summary>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {linkKinds.map(({ key, label, base }) => (
                  <label key={key} className="flex flex-col gap-2 text-sm font-medium">
                    {label}
                    <input value={d.links[key] ?? ""} onChange={(e) => set("links", { ...d.links, [key]: e.target.value })} placeholder={base ? "Tu usuario o el enlace" : "tu-sitio.com"} autoCapitalize="none" className={field} />
                  </label>
                ))}
              </div>
            </details>

            <details className="rounded-2xl border border-border p-4">
              <summary className={`cursor-pointer rounded text-sm font-medium ${focusRing}`}>Perfil profesional (opcional)</summary>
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
              <p role="status" className={`text-sm ${msg.ok ? "" : "text-destructive"}`}>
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
          <Invites />
          <Games owner={userId} />
          <section className={`${card} flex items-center justify-between gap-3 p-5`}>
            <div className="min-w-0">
              <p className="text-[15px] font-medium">Contraseña</p>
              <p className="text-[14px] text-muted-foreground">Para entrar sin esperar un correo.</p>
            </div>
            <Link href={passwordPath("/ajustes")} className={ghostButton}>
              Poner o cambiar
            </Link>
          </section>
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
