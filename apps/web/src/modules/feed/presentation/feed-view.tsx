"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { publishPost, toggleReaction } from "../application/feed";
import { describe, reactionEmojis, summarizeReactions, timeAgo, type ActivityItem } from "../domain/activity";
import { supabaseFeedRepository as repo } from "../infrastructure/supabase-activity";

const PAGE = 30;

export function FeedView() {
  const { userId, profile } = useSession();
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<"circle" | "members">("circle");
  const [error, setError] = useState<string | null>(null);
  const profiles = useProfiles((items ?? []).map((i) => i.actor));

  const load = useCallback(async () => {
    const page = await repo.latest(PAGE);
    setItems(page);
    setMore(page.length === PAGE);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    load().catch((e) => setError((e as Error).message));
  }, [load]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    const r = await publishPost(repo, text, visibility);
    if (!r.ok) return setError(r.error);
    setText("");
    setError(null);
    load();
  }

  async function react(item: ActivityItem, emoji: (typeof reactionEmojis)[number]) {
    const updated = await toggleReaction(repo, item, emoji, userId);
    setItems((xs) => xs?.map((x) => (x.id === item.id ? updated : x)) ?? null);
  }

  return (
    <>
      <PageHeader title="Feed" subtitle="Lo que anda haciendo tu gente: días completos, rachas, metas y planes." />
      <div className="mx-auto max-w-[680px]">
        <form onSubmit={post} className={`${card} mb-5 p-4`}>
          <div className="flex gap-3">
            <Avatar profile={profile} />
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="¿Qué hay de nuevo?"
              aria-label="Publicación"
              className="min-h-16 flex-1 resize-none bg-transparent pt-2 text-[16px] outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex gap-2">
              <button type="button" aria-pressed={visibility === "circle"} onClick={() => setVisibility("circle")} className={`${chip} py-1 text-[13px]`}>
                Mis grupos
              </button>
              <button type="button" aria-pressed={visibility === "members"} onClick={() => setVisibility("members")} className={`${chip} py-1 text-[13px]`}>
                Toda la red
              </button>
            </div>
            <button disabled={!text.trim()} className={`${pillButton} h-9`}>
              Publicar
            </button>
          </div>
          {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        </form>

        {items === null ? (
          <div className={`${card} h-40 animate-pulse`} />
        ) : items.length === 0 ? (
          <div className={`${card} p-10 text-center`}>
            <p className="text-lg font-semibold">Todavía está tranquilo</p>
            <p className="mt-2 text-muted-foreground">
              Uní a tu gente en <Link href="/grupos" className="text-brand hover:underline">Grupos</Link> y completá tu día para empezar.
            </p>
          </div>
        ) : (
          <ul className={`${card} overflow-hidden`}>
            {items.map((item) => {
              const p = profiles.get(item.actor);
              const isPost = item.kind === "post";
              return (
                <li key={item.id} className="flex gap-3 border-b border-border/60 px-4 py-4 last:border-b-0">
                  <Link href={p ? `/u/${p.handle}` : "#"} className={`shrink-0 rounded-full ${focusRing}`}>
                    <Avatar profile={p} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px]">
                      <Link href={p ? `/u/${p.handle}` : "#"} className="font-semibold hover:underline">
                        {p?.displayName || p?.handle || "…"}
                      </Link>{" "}
                      <span className="text-muted-foreground">
                        {p ? `@${p.handle}` : ""} · {timeAgo(item.createdAt)}
                      </span>
                    </p>
                    <p className={`mt-1 text-[15px] whitespace-pre-line ${isPost ? "" : "text-muted-foreground"}`}>
                      {isPost ? item.body : <>{item.kind === "streak" ? "🔥 " : item.kind === "goal_done" ? "🏆 " : item.kind === "event_new" ? "📅 " : "✅ "}{describe(item)}</>}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {summarizeReactions(item.reactions, userId).map((r) => (
                        <button key={r.emoji} aria-pressed={r.mine} onClick={() => react(item, r.emoji)} className={`${chip} px-2 py-0.5 text-[13px]`}>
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
                    </div>
                  </div>
                  {item.actor === userId ? (
                    <button
                      aria-label="Borrar"
                      onClick={async () => {
                        await repo.remove(item.id);
                        setItems((xs) => xs?.filter((x) => x.id !== item.id) ?? null);
                      }}
                      className={`self-start rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  ) : null}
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
              const page = await repo.latest(PAGE, last?.createdAt);
              setItems((xs) => [...(xs ?? []), ...page]);
              setMore(page.length === PAGE);
            }}
          >
            Ver más
          </button>
        ) : null}
      </div>
    </>
  );
}
