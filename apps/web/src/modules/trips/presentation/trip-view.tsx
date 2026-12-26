"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { isPlanId } from "@/modules/calendar/domain/plan";
import { Feed } from "@/modules/feed/presentation/feed";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton } from "@/shared/presentation/app-shell";
import { estimate, type Cost } from "../domain/estimate";
import type { Idea } from "../domain/itinerary";
import { answerTo, phaseOf, tripLink, tripWhatsapp, type Trip } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";
import { TripCard } from "./trip-card";
import { TripCosts } from "./trip-costs";
import { TripDialog } from "./trip-dialog";
import { TripIdeas } from "./trip-ideas";
import { TripSavings } from "./trip-savings";

type Loaded = { trip: Trip; costs: Cost[]; saved: number; progress: number | null; ideas: Idea[] };

/** Destino del enlace compartido. Sin acceso o sin paseo, el mensaje es el mismo. */
export function TripView() {
  const { id } = useParams<{ id: string }>();
  const { userId, profile } = useSession();
  const router = useRouter();
  const [data, setData] = useState<Loaded | null | undefined>(undefined);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const trip = isPlanId(id) ? await repo.byId(id) : null;
      if (!trip) return setData(null);
      const [costs, saved, progress, ideas] = await Promise.all([repo.costs(id), repo.mySavings(id), repo.groupProgress(id), repo.ideas(id)]);
      setData({ trip, costs, saved, progress, ideas });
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

  async function remove(trip: Trip) {
    if (!confirm(`¿Borrar el paseo a “${trip.destination}”? También se borran sus gastos, ideas y publicaciones, y lo que cada quien anotó de ahorro.`)) return;
    try {
      await repo.remove(trip.id);
      router.replace("/paseos");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const back = (
    <Link href="/paseos" className={`mb-4 inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-[14px] text-muted-foreground hover:text-foreground ${focusRing}`}>
      <ArrowLeft className="size-4" /> Paseos
    </Link>
  );
  const alert = error ? <p role="alert" className="mb-4 text-destructive">{error}</p> : null;

  if (!data) {
    return (
      <div>
        {back}
        {alert}
        {data === null ? (
          <div className={`${card} px-6 py-12 text-center`}>
            <p className="text-lg font-semibold">No podés ver este paseo</p>
            <p className="mx-auto mt-2 max-w-sm text-muted-foreground">Puede que ya no exista o que sea de un grupo en el que no estás. Pedile a quien te pasó el enlace que te sume.</p>
          </div>
        ) : error ? null : (
          <div className={`${card} h-60 animate-pulse`} />
        )}
      </div>
    );
  }

  const { trip, costs, saved, progress, ideas } = data;
  const today = toLocalDate(new Date(), profile.timezone);
  const phase = phaseOf(trip, today);
  const total = estimate(costs, trip);
  const manages = trip.owner === userId || groups?.find((g) => g.id === trip.groupId)?.owner === userId;
  const memories = (
    <section aria-labelledby="recuerdo">
      <h2 id="recuerdo" className="mb-2.5 text-[24px] font-semibold">
        Recuerdo
      </h2>
      <Feed tripId={trip.id} />
    </section>
  );

  return (
    <div>
      {back}
      {alert}
      <TripCard trip={trip} me={userId} groups={groups ?? []} today={today} onChanged={reload} max={8} />
      <div className="mt-3 mb-8 flex flex-wrap gap-2">
        <a href={tripWhatsapp(location.origin, trip.id)} target="_blank" rel="noopener noreferrer" className={ghostButton}>
          <MessageCircle className="size-4" /> WhatsApp
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(tripLink(location.origin, trip.id));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className={ghostButton}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : "Copiar enlace"}
        </button>
        {manages ? (
          <>
            <button type="button" onClick={() => setEditing(true)} className={ghostButton}>
              <Pencil className="size-4" /> Editar
            </button>
            <button type="button" onClick={() => remove(trip)} className={`${ghostButton} text-destructive`}>
              <Trash2 className="size-4" /> Borrar
            </button>
          </>
        ) : null}
      </div>

      <div className="flex flex-col gap-10">
        {phase === "past" ? memories : null}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-7 gap-y-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <TripCosts trip={trip} costs={costs} total={total} me={userId} manages={manages} today={today} onChanged={reload} />
          {phase !== "past" && answerTo(trip, userId) !== "no" ? (
            <TripSavings key={saved} trip={trip} goal={total.status === "ready" ? total.perPerson : null} saved={saved} progress={progress} accent={profile.accent} me={userId} today={today} onChanged={reload} />
          ) : null}
        </div>
        <TripIdeas trip={trip} ideas={ideas} me={userId} manages={manages} onChanged={reload} />
        {phase === "ongoing" ? memories : null}
      </div>
      {editing ? <TripDialog trip={trip} groups={groups ?? []} onClose={() => setEditing(false)} onSaved={reload} /> : null}
    </div>
  );
}
