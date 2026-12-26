import { fail, ok, type Result } from "@/shared/domain/visibility";
import { validateGroup, type Group, type GroupDraft, type Member } from "../domain/group";

export type GroupRepository = {
  mine(): Promise<Group[]>;
  members(groupId: string): Promise<Member[]>;
  create(d: GroupDraft): Promise<Group>;
  update(id: string, d: GroupDraft): Promise<void>;
  remove(id: string): Promise<void>;
  join(code: string): Promise<string>;
  /** Código de mi invitación vigente al grupo; la crea si hace falta. */
  invite(groupId: string): Promise<string>;
  /** Entra al grupo de una invitación. No falla si ya estaba. */
  accept(code: string): Promise<string>;
  /** Salir, o sacar a alguien si sos el dueño. */
  removeMember(groupId: string, userId: string): Promise<void>;
  /** Devuelve el código nuevo; el anterior deja de servir. */
  rotateCode(groupId: string): Promise<string>;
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

export async function editGroup(repo: GroupRepository, id: string, d: GroupDraft): Promise<Result<GroupDraft>> {
  const v = validateGroup(d);
  if (!v.ok) return v;
  try {
    await repo.update(id, v.value);
    return v;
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
