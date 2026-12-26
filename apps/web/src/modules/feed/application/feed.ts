import { fail, ok, type Result } from "@/shared/domain/visibility";
import { photoPath, validateComment, validatePost, type ActivityItem, type Comment, type PostAudience, type ReactionEmoji } from "../domain/activity";

export type FeedRepository = {
  /** Del feed general, o de un paseo. */
  latest(limit: number, before?: string, tripId?: string): Promise<ActivityItem[]>;
  post(p: { id: string; body: string; visibility: PostAudience; tripId?: string; photoPath: string | null }): Promise<void>;
  remove(id: string): Promise<void>;
  react(activityId: string, emoji: ReactionEmoji): Promise<void>;
  unreact(activityId: string, emoji: ReactionEmoji, userId: string): Promise<void>;
};

export type CommentRepository = {
  of(activityId: string): Promise<Comment[]>;
  add(activityId: string, body: string): Promise<Comment>;
  remove(id: string): Promise<void>;
};

export type PhotoStorage = {
  upload(path: string, photo: Blob): Promise<void>;
  remove(path: string): Promise<void>;
};

type Deps = { repo: FeedRepository; photos: PhotoStorage };

export type PostDraft = { id: string; actor: string; body: string; visibility: PostAudience; tripId?: string; photo: Blob | null };

export async function publishPost({ repo, photos }: Deps, d: PostDraft): Promise<Result<void>> {
  const v = validatePost(d.body, d.photo !== null);
  if (!v.ok) return v;
  const path = d.photo ? photoPath(d.actor, d.id) : null;
  try {
    if (d.photo && path) await photos.upload(path, d.photo);
  } catch (e) {
    return fail((e as Error).message);
  }
  try {
    await repo.post({ id: d.id, body: v.value, visibility: d.visibility, tripId: d.tripId, photoPath: path });
    return ok(undefined);
  } catch (e) {
    if (path) await photos.remove(path).catch(() => {});
    return fail((e as Error).message);
  }
}

export async function removePost({ repo, photos }: Deps, item: ActivityItem): Promise<void> {
  await repo.remove(item.id);
  // Sin la publicación, la foto ya no la ve nadie más; si falla el borrado, solo ocupa espacio.
  if (item.photo) await photos.remove(item.photo.path).catch(() => {});
}

export async function addComment(repo: CommentRepository, activityId: string, body: string): Promise<Result<Comment>> {
  const v = validateComment(body);
  if (!v.ok) return v;
  try {
    return ok(await repo.add(activityId, v.value));
  } catch (e) {
    return fail((e as Error).message);
  }
}

/** Alterna una reacción y devuelve el item actualizado de forma optimista. */
export async function toggleReaction(repo: FeedRepository, item: ActivityItem, emoji: ReactionEmoji, me: string): Promise<ActivityItem> {
  const mine = item.reactions.some((r) => r.userId === me && r.emoji === emoji);
  if (mine) await repo.unreact(item.id, emoji, me);
  else await repo.react(item.id, emoji);
  return {
    ...item,
    reactions: mine ? item.reactions.filter((r) => !(r.userId === me && r.emoji === emoji)) : [...item.reactions, { userId: me, emoji }],
  };
}
