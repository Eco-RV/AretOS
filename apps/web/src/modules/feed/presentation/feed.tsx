"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ImagePlus, MessageCircle, Trash2, X } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { isPlanId } from "@/modules/calendar/domain/plan";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { inkOn } from "@/shared/domain/color";
import { preparePhoto } from "@/shared/infrastructure/photo";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, focusRing, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { publishPost, removePost, toggleReaction } from "../application/feed";
import { commentsLabel, describe, reactionEmojis, summarizeReactions, timeAgo, type ActivityItem } from "../domain/activity";
import { supabasePhotos } from "../infrastructure/photo";
import { supabaseFeedRepository as repo } from "../infrastructure/supabase-activity";
import { Comments } from "./comments";

const PAGE = 30;
const deps = { repo, photos: supabasePhotos };

/** El feed general o, con `tripId`, las fotos y publicaciones de un paseo. */
export function Feed({ tripId }: { tripId?: string }) {
  const { userId, profile } = useSession();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<"circle" | "members">("circle");
  const [photo, setPhoto] = useState<{ blob: Blob; preview: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profiles = useProfiles((items ?? []).map((i) => i.actor));

  const load = useCallback(async () => {
    const page = await repo.latest(PAGE, undefined, tripId);
    setItems(page);
    setMore(page.length === PAGE);
  }, [tripId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    load().catch((e) => setError((e as Error).message));
  }, [load]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await publishPost(deps, { id: crypto.randomUUID(), actor: userId, body: text, visibility: tripId ? "trip" : visibility, tripId, photo: photo?.blob ?? null });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setText("");
    dropPhoto();
    setError(null);
    load().catch((err) => setError((err as Error).message));
  }

  function toggleComments(id: string) {
    setOpen((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function dropPhoto() {
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto(null);
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const blob = await preparePhoto(file);
      dropPhoto();
      setPhoto({ blob, preview: URL.createObjectURL(blob) });
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function react(item: ActivityItem, emoji: (typeof reactionEmojis)[number]) {
    const updated = await toggleReaction(repo, item, emoji, userId);
    setItems((xs) => xs?.map((x) => (x.id === item.id ? updated : x)) ?? null);
  }

  return (
    <div>
      <form onSubmit={post} className={`${card} mb-5 p-4`}>
        <div className="flex gap-3">
          <Avatar profile={profile} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder={tripId ? "¿Qué hicieron?" : "¿Qué hay de nuevo?"}
            aria-label="Publicación"
            className="min-h-16 flex-1 resize-none bg-transparent pt-2 text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </div>
        {photo ? (
          <div className="relative mt-3 w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:) */}
            <img src={photo.preview} alt="Foto por publicar" className="max-h-60 rounded-2xl" />
            <button type="button" aria-label="Quitar foto" onClick={dropPhoto} className={`absolute top-2 right-2 rounded-full bg-background/80 p-1.5 hover:bg-background ${focusRing}`}>
              <X className="size-4" />
            </button>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 pt-1">
          <div className="-ml-1.5 flex items-center gap-1.5">
            <label className="cursor-pointer rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-brand">
              <ImagePlus className="size-5" aria-hidden />
              <span className="sr-only">Agregar foto</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickPhoto} className="sr-only" />
            </label>
            {tripId ? null : <>
            <button type="button" aria-pressed={visibility === "circle"} onClick={() => setVisibility("circle")} className={`${chip} text-[13px]`}>
              Mis grupos
            </button>
            <button type="button" aria-pressed={visibility === "members"} onClick={() => setVisibility("members")} className={`${chip} text-[13px]`}>
              Toda la red
            </button>
            </>}
          </div>
          <button disabled={busy || (!text.trim() && !photo)} className={`${pillButton} ml-auto px-4!`}>
            {busy ? "Publicando…" : "Publicar"}
          </button>
        </div>
        {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
      </form>

      {items === null ? (
        <div className={`${card} h-40 animate-pulse`} />
      ) : items.length === 0 ? (
        <div className={`${card} p-10 text-center`}>
          <p className="text-lg font-semibold">{tripId ? "Todavía no hay fotos" : "Todavía está tranquilo"}</p>
          <p className="mt-2 text-muted-foreground">
            {tripId ? "Subí la primera: la ve solo el grupo del paseo." : <>Uní a tu gente en <Link href="/grupos" className="font-medium text-foreground underline underline-offset-4">Grupos</Link> y contales en qué andás.</>}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const p = profiles.get(item.actor);
            const isPost = item.kind === "post";
            const planId = item.kind === "event_new" && isPlanId(item.payload.event_id) ? item.payload.event_id : null;
            return (
              <li key={item.id} className={`${card} p-3.5`}>
                {/* La barra de quien publica, igual que en los planes. */}
                <div
                  className={`flex min-h-[46px] items-center gap-2.5 rounded-full pr-2 ${isPost ? "bg-secondary pl-[7px]" : ""}`}
                  style={isPost && p ? { background: p.accent, color: inkOn(p.accent) } : undefined}
                >
                  <Link href={p ? `/u/${p.handle}` : "#"} className={`flex min-w-0 items-center gap-2.5 rounded-full pr-1 hover:underline ${focusRing}`}>
                    <Avatar profile={p} size="sm" plain={isPost} />
                    <span className="truncate font-semibold">{p?.displayName || p?.handle || "…"}</span>
                  </Link>
                  <span className={`shrink-0 text-[14px] ${isPost ? "" : "text-muted-foreground"}`}>{timeAgo(item.createdAt)}</span>
                {item.actor === userId ? (
                  <button
                    aria-label="Borrar"
                    onClick={async () => {
                      try {
                        await removePost(deps, item);
                        setItems((xs) => xs?.filter((x) => x.id !== item.id) ?? null);
                      } catch (err) {
                        setError((err as Error).message);
                      }
                    }}
                    className={`ml-auto rounded-full p-2 hover:bg-black/10 ${focusRing}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                ) : null}
                </div>
                <div className="px-1">
                  {item.body || !isPost ? <p className={`mt-2.5 text-[16px] break-words whitespace-pre-line ${isPost ? "" : "text-muted-foreground"}`}>
                    {isPost ? item.body : <>{item.kind === "streak" ? "🔥 " : item.kind === "goal_done" ? "🏆 " : item.kind === "event_new" ? "📅 " : "✅ "}{planId ? <Link href={`/planes/${planId}`} className="hover:underline">{describe(item)}</Link> : describe(item)}</>}
                  </p> : null}
                  {item.photo ? (
                    item.photo.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- enlace firmado y temporal del bucket privado
                      <img src={item.photo.url} alt={`Foto de ${p?.displayName || p?.handle || "tu gente"}`} loading="lazy" className="mt-3 max-h-[620px] w-full rounded-[20px] object-cover" />
                    ) : (
                      <p className="mt-2 text-[14px] text-muted-foreground">No pudimos cargar la foto.</p>
                    )
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {summarizeReactions(item.reactions, userId).map((r) => (
                      <button key={r.emoji} aria-pressed={r.mine} onClick={() => react(item, r.emoji)} className={`${chip} px-3 font-semibold`}>
                        {r.emoji} {r.count}
                      </button>
                    ))}
                    <span className="flex gap-0.5">
                      {reactionEmojis
                        .filter((e) => !item.reactions.some((r) => r.emoji === e))
                        .map((e) => (
                          <button key={e} aria-label={`Reaccionar ${e}`} onClick={() => react(item, e)} className={`rounded-full px-1.5 py-0.5 text-[14px] opacity-40 grayscale hover:opacity-100 hover:grayscale-0 ${focusRing}`}>
                            {e}
                          </button>
                        ))}
                    </span>
                    <button
                      type="button"
                      aria-expanded={open.has(item.id)}
                      onClick={() => toggleComments(item.id)}
                      className={`ml-auto flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[13px] text-muted-foreground hover:text-foreground ${focusRing}`}
                    >
                      <MessageCircle className="size-4" aria-hidden /> {commentsLabel(item.commentCount)}
                    </button>
                  </div>
                  {open.has(item.id) ? (
                    <Comments
                      item={item}
                      onCount={(commentCount) => setItems((xs) => xs?.map((x) => (x.id === item.id ? { ...x, commentCount } : x)) ?? null)}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {more ? (
        <button
          className={`${ghostButton} mx-auto mt-4 flex`}
          onClick={async () => {
            const last = items?.[items.length - 1];
            const page = await repo.latest(PAGE, last?.createdAt, tripId);
            setItems((xs) => [...(xs ?? []), ...page]);
            setMore(page.length === PAGE);
          }}
        >
          Ver más
        </button>
      ) : null}
    </div>
  );
}
