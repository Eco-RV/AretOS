"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { nextPlan } from "@/modules/calendar/domain/plan";
import { PlanCard } from "@/modules/calendar/presentation/plan-card";
import { PlanRow } from "@/modules/calendar/presentation/plan-row";
import { usePlans } from "@/modules/calendar/presentation/use-plans";
import { Feed } from "@/modules/feed/presentation/feed";
import { card, focusRing, pillButton } from "@/shared/presentation/app-shell";

const ROWS = 4;

/** Portada: el próximo plan arriba; abajo, el feed y los planes que siguen. */
export function HomeView() {
  const { userId, profile } = useSession();
  const { plans, groups, error, reload } = usePlans(profile.timezone);
  const next = plans ? nextPlan(plans, userId, new Date(), profile.timezone) : null;
  const others = plans?.filter((p) => p !== next) ?? [];

  return (
    <div>
      <section aria-labelledby="proximo-plan" className="mb-8">
        <h1 id="proximo-plan" className="sr-only">
          Próximo plan
        </h1>
        {error ? (
          <p role="alert" className="text-destructive">{error}</p>
        ) : plans === null ? (
          <div className={`${card} h-52 animate-pulse`} />
        ) : next ? (
          <PlanCard event={next} me={userId} groups={groups ?? []} timeZone={profile.timezone} onChanged={reload} />
        ) : (
          <div className={`${card} flex flex-wrap items-center justify-between gap-4 p-6`}>
            <div>
              <p className="text-lg font-semibold">Todavía no hay fecha</p>
              <p className="mt-1 text-[15px] text-muted-foreground">Proponé algo y que tu gente diga si va.</p>
            </div>
            <Link href="/planes?nuevo" className={pillButton}>
              <Plus className="size-[18px]" /> Proponer un plan
            </Link>
          </div>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-7 gap-y-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        {others.length ? (
          <section aria-labelledby="lo-que-sigue" className="lg:col-start-2">
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <h2 id="lo-que-sigue" className="text-[20px] font-semibold">
                Lo que sigue
              </h2>
              <Link href="/planes" className={`rounded text-[14px] text-muted-foreground underline underline-offset-4 hover:text-foreground ${focusRing}`}>
                Ver planes
              </Link>
            </div>
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {others.slice(0, ROWS).map((e) => (
                <li key={e.id}>
                  <PlanRow event={e} timeZone={profile.timezone} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <section aria-labelledby="feed" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h2 id="feed" className="mb-2.5 text-[20px] font-semibold">
            Tu gente
          </h2>
          <Feed />
        </section>
      </div>
    </div>
  );
}
