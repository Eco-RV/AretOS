import { fail, ok, type Result } from "@/shared/domain/visibility";

export type ActivityKind = "post" | "day_complete" | "streak" | "goal_done" | "event_new" | "joined";
export type ReactionEmoji = "🔥" | "💪" | "❤️" | "👏" | "😂";
export const reactionEmojis: ReactionEmoji[] = ["🔥", "💪", "❤️", "👏", "😂"];

export type Reaction = { userId: string; emoji: ReactionEmoji };

export type PostAudience = "circle" | "members" | "trip";

export type ActivityItem = {
  id: string;
  actor: string;
  kind: ActivityKind;
  body: string;
  payload: Record<string, unknown>;
  /** trip: solo el grupo de ese paseo. */
  visibility: PostAudience;
  createdAt: string;
  /** url es null si la foto no se pudo cargar. */
  photo: { path: string; url: string | null } | null;
  reactions: Reaction[];
  commentCount: number;
};

export type Comment = { id: string; author: string; body: string; createdAt: string };

/** Texto de la actividad, en tercera persona, para el feed. */
export function describe(item: ActivityItem): string {
  switch (item.kind) {
    case "day_complete":
      return `completó todo su día${typeof item.payload.streak === "number" && item.payload.streak > 1 ? ` · ${item.payload.streak} días seguidos` : ""}`;
    case "streak":
      return `llegó a ${item.payload.days} días seguidos 🔥`;
    case "goal_done":
      return `cumplió una meta: ${item.body}`;
    case "event_new":
      return `creó un evento: ${item.body}`;
    case "joined":
      return "se unió a Aret";
    default:
      return item.body;
  }
}

export function summarizeReactions(reactions: Reaction[], me: string) {
  return reactionEmojis
    .map((emoji) => {
      const of = reactions.filter((r) => r.emoji === emoji);
      return { emoji, count: of.length, mine: of.some((r) => r.userId === me) };
    })
    .filter((r) => r.count > 0);
}

/** Ruta en el almacenamiento. Lleva autor y publicación porque la base los exige iguales a los de la fila. */
export function photoPath(actor: string, postId: string): string {
  return `${actor}/${postId}/foto.jpg`;
}

export function validatePost(body: string, hasPhoto = false): Result<string> {
  const text = body.trim();
  if (!text && !hasPhoto) return fail("Escribí algo");
  if (text.length > 500) return fail("Máximo 500 caracteres");
  return ok(text);
}

export function validateComment(body: string): Result<string> {
  const text = body.trim();
  if (!text) return fail("Escribí algo");
  if (text.length > 500) return fail("Máximo 500 caracteres");
  return ok(text);
}

/** Lo borra quien lo escribió o quien hizo la publicación. La base aplica la misma regla. */
export function canDeleteComment(comment: Comment, item: Pick<ActivityItem, "actor">, me: string): boolean {
  return comment.author === me || item.actor === me;
}

export function commentsLabel(count: number): string {
  if (count === 0) return "Comentar";
  return count === 1 ? "1 comentario" : `${count} comentarios`;
}

export function timeAgo(iso: string, now = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "ahora";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(iso).toLocaleDateString("es-CR", { day: "numeric", month: "short" });
}
