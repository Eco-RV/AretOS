"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton } from "@/shared/presentation/app-shell";
import type { CalendarEvent } from "../domain/event";
import { isPlan, isPlanId } from "../domain/plan";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";
import { EventDialog } from "./event-dialog";
import { PlanCard } from "./plan-card";

/** Destino del enlace compartido. Sin acceso o sin plan, el mensaje es el mismo. */
export function PlanView() {
  const { id } = useParams<{ id: string }>();
  const { userId, profile } = useSession();
  const router = useRouter();
  const [event, setEvent] = useState<CalendarEvent | null | undefined>(undefined);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const found = isPlanId(id) ? await repo.byId(id) : null;
      setEvent(found && isPlan(found) ? found : null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    reload();
    supabaseGroupRepository.mine().then(setGroups, () => setGroups([]));
  }, [reload]);

  async function remove() {
    if (!event || !confirm(`¿Borrar “${event.title}”?`)) return;
    try {
      await repo.remove(event.id);
      router.replace("/planes");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="mx-auto max-w-[680px]">
      <Link href="/planes" className={`mb-4 inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[14px] text-muted-foreground hover:text-foreground ${focusRing}`}>
        <ArrowLeft className="size-4" /> Planes
      </Link>
      {error ? <p role="alert" className="mb-4 text-destructive">{error}</p> : null}
      {event === undefined ? (
        error ? null : <div className={`${card} h-60 animate-pulse`} />
      ) : event === null ? (
        <div className={`${card} px-6 py-12 text-center`}>
          <p className="text-lg font-semibold">No podés ver este plan</p>
          <p className="mx-auto mt-2 max-w-sm text-muted-foreground">Puede que ya no exista o que sea de un grupo en el que no estás. Pedile a quien te pasó el enlace que te sume.</p>
        </div>
      ) : (
        <>
          <PlanCard full event={event} me={userId} groups={groups ?? []} timeZone={profile.timezone} onChanged={reload} />
          {event.owner === userId ? (
            <div className="mt-3 flex gap-2">
              <button onClick={() => setEditing(true)} className={`${ghostButton} h-9 text-[14px]`}>
                <Pencil className="size-4" /> Editar
              </button>
              <button onClick={remove} className={`${ghostButton} h-9 text-[14px] text-destructive`}>
                <Trash2 className="size-4" /> Borrar
              </button>
            </div>
          ) : null}
          {editing && groups ? (
            <EventDialog
              plan
              event={event}
              date={toLocalDate(event.startsAt, profile.timezone)}
              groups={groups}
              timeZone={profile.timezone}
              onClose={() => setEditing(false)}
              onSaved={reload}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
