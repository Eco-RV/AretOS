import { fail, ok, type Result } from "@/shared/domain/visibility";

export type GroupKind = "friends" | "family" | "other";

export const groupKinds: { value: GroupKind; label: string; icon: string }[] = [
  { value: "friends", label: "Amigos", icon: "🫂" },
  { value: "family", label: "Familia", icon: "🏡" },
  { value: "other", label: "Otro", icon: "✨" },
];

export type Group = {
  id: string;
  name: string;
  kind: GroupKind;
  color: string;
  owner: string;
  inviteCode: string;
};

export type Member = { userId: string; role: "owner" | "member"; joinedAt: string };

export type GroupDraft = Pick<Group, "name" | "kind" | "color">;

export function validateGroup(d: GroupDraft): Result<GroupDraft> {
  const name = d.name.trim();
  if (!name) return fail("Ponle nombre al grupo");
  if (name.length > 60) return fail("Nombre muy largo");
  if (!/^#[0-9A-Fa-f]{6}$/.test(d.color)) return fail("Color inválido");
  return ok({ ...d, name });
}

/** El dueño saca a cualquiera menos a sí mismo. La base aplica la misma regla. */
export function canRemoveMember(group: Pick<Group, "owner">, member: Pick<Member, "userId">, me: string): boolean {
  return group.owner === me && member.userId !== me;
}

/** Un solo enlace: suma a Aret y al grupo, y lleva a `path`. */
export function joinLink(origin: string, code: string, path = "/grupos"): string {
  return `${origin}/unirme/${encodeURIComponent(code)}${path === "/grupos" ? "" : `?ir=${encodeURIComponent(path)}`}`;
}
