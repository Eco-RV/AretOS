"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { focusRing, ghostButton } from "@/shared/presentation/app-shell";
import { Avatar } from "@/shared/presentation/avatar";
import { addComment } from "../application/feed";
import { canDeleteComment, timeAgo, type ActivityItem, type Comment } from "../domain/activity";
import { supabaseComments as repo } from "../infrastructure/supabase-comments";

/** Hilo de una publicación. Se monta al abrirlo y ahí carga los comentarios. */
export function Comments({ item, onCount }: { item: ActivityItem; onCount: (count: number) => void }) {
  const { userId } = useSession();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profiles = useProfiles((comments ?? []).map((c) => c.author));

  useEffect(() => {
    let alive = true;
    repo.of(item.id).then(
      (found) => alive && setComments(found),
      (e) => alive && setError((e as Error).message),
    );
    return () => {
      alive = false;
    };
  }, [item.id]);

  function show(next: Comment[]) {
    setComments(next);
    onCount(next.length);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !comments) return;
    setBusy(true);
    const r = await addComment(repo, item.id, text);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setText("");
    setError(null);
    show([...comments, r.value]);
  }

  async function remove(comment: Comment) {
    if (busy || !comments) return;
    setBusy(true);
    try {
      await repo.remove(comment.id);
      setError(null);
      show(comments.filter((c) => c.id !== comment.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 border-t border-border/60 pt-3">
      {comments === null && !error ? <p className="text-[14px] text-muted-foreground">Cargando…</p> : null}
      {comments?.length ? (
        <ul className="mb-3 flex flex-col gap-3" aria-label="Comentarios">
          {comments.map((c) => {
            const p = profiles.get(c.author);
            return (
              <li key={c.id} className="flex items-start gap-2">
                <Avatar profile={p} size="sm" />
                <div className="min-w-0 flex-1 text-[14px]">
                  <p>
                    <Link href={p ? `/u/${p.handle}` : "#"} className="font-semibold hover:underline">
                      {p?.displayName || p?.handle || "…"}
                    </Link>{" "}
                    <span className="text-muted-foreground">· {timeAgo(c.createdAt)}</span>
                  </p>
                  <p className="break-words whitespace-pre-line">{c.body}</p>
                </div>
                {canDeleteComment(c, item, userId) ? (
                  <button
                    type="button"
                    aria-label={`Borrar comentario: ${c.body.slice(0, 40)}`}
                    disabled={busy}
                    onClick={() => remove(c)}
                    className={`rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {comments ? (
        <form onSubmit={send} className="flex items-center gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Comentá algo"
            aria-label="Comentario"
            className={`h-9 min-w-0 flex-1 rounded-full border border-border bg-transparent px-4 text-[16px] placeholder:text-muted-foreground ${focusRing}`}
          />
          <button disabled={busy || !text.trim()} className={`${ghostButton} h-9 text-[14px]`}>
            Enviar
          </button>
        </form>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
