import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateGroup, type Group, type GroupDraft, type Member } from "../domain/group";

export type GroupRepository = {
  mine(): Promise<Group[]>;
  members(groupId: string): Promise<Member[]>;
  create(d: GroupDraft): Promise<Group>;
  update(id: string, d: GroupDraft): Promise<void>;
  remove(id: string): Promise<void>;
  join(code: string): Promise<string>;
  leave(groupId: string, userId: string): Promise<void>;
};

export async function createGroup(repo: GroupRepository, d: GroupDraft): Promise<Result<Group>> {
  const v = validateGroup(d);
  if (!v.ok) return v;
  try {
    return ok(await repo.create(v.value));
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function joinGroup(repo: GroupRepository, code: string): Promise<Result<string>> {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,12}$/.test(clean)) return fail("Código de grupo inválido");
  try {
    return ok(await repo.join(clean));
  } catch (e) {
    return fail((e as Error).message);
  }
}
