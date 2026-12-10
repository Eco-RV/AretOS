import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validatePost, type ActivityItem, type ReactionEmoji } from "../domain/activity";

export type FeedRepository = {
  latest(limit: number, before?: string): Promise<ActivityItem[]>;
  post(body: string, visibility: "circle" | "members"): Promise<void>;
  remove(id: string): Promise<void>;
  react(activityId: string, emoji: ReactionEmoji): Promise<void>;
  unreact(activityId: string, emoji: ReactionEmoji, userId: string): Promise<void>;
};

export async function publishPost(repo: FeedRepository, body: string, visibility: "circle" | "members"): Promise<Result<void>> {
  const v = validatePost(body);
  if (!v.ok) return v;
  try {
    await repo.post(v.value, visibility);
    return ok(undefined);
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
