"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Copy, LogOut, Plus, Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { accentPresets } from "@/modules/profile/domain/profile";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { Avatar } from "@/shared/presentation/avatar";
import { card, chip, field, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { createGroup, joinGroup } from "../application/groups";
import { groupKinds, inviteLink, type Group, type GroupKind, type Member } from "../domain/group";
import { supabaseGroupRepository as repo } from "../infrastructure/supabase-group-repository";

function GroupCard({ group, me, onChanged }: { group: Group; me: string; onChanged: () => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [copied, setCopied] = useState(false);
  const profiles = useProfiles(members.map((m) => m.userId));
  const kind = groupKinds.find((k) => k.value === group.kind);
  const isOwner = group.owner === me;

  useEffect(() => {
    repo.members(group.id).then(setMembers);
  }, [group.id]);

  async function copy() {
    await navigator.clipboard.writeText(inviteLink(location.origin, group.inviteCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article className={`${card} overflow-hidden`}>
      <div className="h-2" style={{ background: group.color }} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              {kind?.icon} {group.name}
            </h2>
            <p className="text-[13px] text-muted-foreground">
              {kind?.label} · {members.length} {members.length === 1 ? "miembro" : "miembros"}
            </p>
          </div>
          {isOwner ? (
            <button
              aria-label={`Borrar ${group.name}`}
              className={`rounded-full p-2 text-muted-foreground hover:bg-accent hover:text-destructive ${focusRing}`}
              onClick={async () => {
                if (!confirm(`¿Borrar el grupo “${group.name}”? Sus eventos de grupo también se borran.`)) return;
                await repo.remove(group.id);
                onChanged();
              }}
            >
              <Trash2 className="size-4" />
            </button>
          ) : (
            <button
              aria-label={`Salir de ${group.name}`}
              className={`rounded-full p-2 text-muted-foreground hover:bg-accent ${focusRing}`}
              onClick={async () => {
                if (!confirm(`¿Salir de “${group.name}”?`)) return;
                await repo.leave(group.id, me);
                onChanged();
              }}
            >
              <LogOut className="size-4" />
            </button>
          )}
        </div>

        <ul className="mt-4 flex flex-wrap gap-2">
          {members.map((m) => {
            const p = profiles.get(m.userId);
            return (
              <li key={m.userId}>
                <Link href={p ? `/u/${p.handle}` : "#"} className={`flex items-center gap-2 rounded-full bg-secondary py-1 pr-3 pl-1 text-[14px] hover:bg-accent ${focusRing}`}>
                  <Avatar profile={p} size="sm" />
                  {p?.displayName || p?.handle || "…"}
                  {m.role === "owner" ? <span className="text-[11px] text-muted-foreground">dueño</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="text-[13px] text-muted-foreground">Código:</span>
          <code className="rounded-md bg-secondary px-2 py-1 font-mono text-[13px] tracking-wider">{group.inviteCode}</code>
          <button onClick={copy} className={`${ghostButton} ml-auto h-9 text-[14px]`}>
            {copied ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar enlace"}
          </button>
        </div>
      </div>
    </article>
  );
}

export function GroupsView() {
  const { userId } = useSession();
  const router = useRouter();
  const params = useSearchParams();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<GroupKind>("friends");
  const [color, setColor] = useState(accentPresets[0]);
  const [code, setCode] = useState(params.get("unirme") ?? "");
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const reload = useCallback(() => repo.mine().then(setGroups), []);
  useEffect(() => {
    reload();
  }, [reload]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const r = await createGroup(repo, { name, kind, color });
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    setName("");
    setMsg({ tone: "ok", text: `Grupo “${r.value.name}” creado. Compartí el enlace para invitar.` });
    reload();
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const r = await joinGroup(repo, code);
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    setCode("");
    router.replace("/grupos");
    setMsg({ tone: "ok", text: "¡Listo! Ya sos parte del grupo." });
    reload();
  }

  return (
    <>
      <PageHeader title="Grupos" subtitle="Amigos, familia: con quién compartís tu calendario, metas y rachas." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid gap-4 md:grid-cols-2" aria-label="Mis grupos">
          {groups === null ? (
            <div className={`${card} h-40 animate-pulse`} />
          ) : groups.length === 0 ? (
            <div className={`${card} p-8 text-center md:col-span-2`}>
              <p className="text-lg font-semibold">Todavía no tenés grupos</p>
              <p className="mt-2 text-muted-foreground">Creá uno para tu familia o tus amigos, o unite con un código.</p>
            </div>
          ) : (
            groups.map((g) => <GroupCard key={g.id} group={g} me={userId} onChanged={reload} />)
          )}
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          {msg ? (
            <p role="status" className={`rounded-2xl border px-4 py-3 text-[14px] ${msg.tone === "ok" ? "border-brand/40 text-brand" : "border-destructive/40 text-destructive"}`}>
              {msg.text}
            </p>
          ) : null}

          <form onSubmit={join} className={`${card} flex flex-col gap-3 p-5`}>
            <h2 className="font-semibold">Unirme con código</h2>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código del grupo" className={`${field} font-mono uppercase`} />
            <button className={`${ghostButton} justify-center`}>Unirme</button>
          </form>

          <form onSubmit={create} className={`${card} flex flex-col gap-3 p-5`}>
            <h2 className="font-semibold">Nuevo grupo</h2>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Familia Reid" className={field} maxLength={60} />
            <div className="flex flex-wrap gap-2">
              {groupKinds.map((k) => (
                <button key={k.value} type="button" aria-pressed={kind === k.value} onClick={() => setKind(k.value)} className={chip}>
                  {k.icon} {k.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Color">
              {accentPresets.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={c}
                  onClick={() => setColor(c)}
                  className={`size-7 rounded-full ring-offset-2 ring-offset-card aria-checked:ring-2 aria-checked:ring-foreground ${focusRing}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <button className={`${pillButton} justify-center`}>
              <Plus className="size-[18px]" /> Crear grupo
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}
