"use client";

import { useState } from "react";
import { RefreshCw, Trash2, UserMinus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Profile } from "@/modules/profile/domain/profile";
import { focusRing, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { Avatar } from "@/shared/presentation/avatar";
import { editGroup } from "../application/groups";
import { canRemoveMember, type Group, type GroupDraft, type Member } from "../domain/group";
import { supabaseGroupRepository as repo } from "../infrastructure/supabase-group-repository";
import { GroupFields } from "./group-fields";

/** Ajustes del grupo, solo para su dueño. Montalo solo cuando está abierto: de ahí salen los valores iniciales. */
export function GroupSettings({
  group,
  me,
  members,
  profiles,
  onClose,
  onChanged,
}: {
  group: Group;
  me: string;
  members: Member[];
  profiles: Map<string, Profile>;
  onClose: () => void;
  /** Relee el grupo y sus miembros. */
  onChanged: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<GroupDraft>({ name: group.name, kind: group.kind, color: group.color });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = members.filter((m) => canRemoveMember(group, m, me));

  /** Devuelve si salió bien. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const saved = await run(async () => {
      const r = await editGroup(repo, group.id, draft);
      if (!r.ok) throw new Error(r.error);
    });
    if (saved) onClose();
  }

  async function remove(member: Member, name: string) {
    if (!confirm(`¿Sacar a ${name} de “${group.name}”? El código del grupo cambia, para que no vuelva a entrar con el anterior.`)) return;
    await run(() => repo.removeMember(group.id, member.userId));
  }

  async function rotate() {
    if (!confirm("¿Cambiar el código? Los enlaces que ya compartiste dejan de servir. Quien está en el grupo sigue.")) return;
    await run(async () => void (await repo.rotateCode(group.id)));
  }

  async function removeGroup() {
    if (!confirm(`¿Borrar el grupo “${group.name}”? Sus eventos de grupo también se borran.`)) return;
    if (await run(() => repo.remove(group.id))) onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-border bg-background sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">Ajustes del grupo</DialogTitle>
          <DialogDescription>Solo vos, que lo creaste, podés cambiarlos.</DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="flex flex-col gap-3">
          <GroupFields value={draft} onChange={setDraft} />
          <button disabled={busy} className={`${pillButton} justify-center`}>
            Guardar grupo
          </button>
        </form>

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

        <section aria-labelledby="miembros" className="border-t border-border pt-4">
          <h3 id="miembros" className="font-semibold">Miembros</h3>
          {others.length === 0 ? <p className="mt-2 text-[14px] text-muted-foreground">Por ahora solo estás vos.</p> : null}
          <ul className="mt-2 flex flex-col gap-1">
            {others.map((m) => {
              const p = profiles.get(m.userId);
              const name = p?.displayName || p?.handle || "esta persona";
              return (
                <li key={m.userId} className="flex items-center gap-2 py-1">
                  <Avatar profile={p} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{name}</span>
                  <button type="button" disabled={busy} aria-label={`Sacar a ${name}`} onClick={() => remove(m, name)} className={`rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}>
                    <UserMinus className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="codigo" className="border-t border-border pt-4">
          <h3 id="codigo" className="font-semibold">Código para unirse</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-secondary px-2 py-1 font-mono text-[14px] tracking-wider">{group.inviteCode}</code>
            <button type="button" disabled={busy} onClick={rotate} className={`${ghostButton} ml-auto h-9 text-[14px]`}>
              <RefreshCw className="size-4" /> Cambiar código
            </button>
          </div>
        </section>

        <button type="button" disabled={busy} onClick={removeGroup} className={`${ghostButton} justify-center text-destructive`}>
          <Trash2 className="size-4" /> Borrar grupo
        </button>
      </DialogContent>
    </Dialog>
  );
}
