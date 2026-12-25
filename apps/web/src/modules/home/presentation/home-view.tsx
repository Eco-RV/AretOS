"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { nextPlan } from "@/modules/calendar/domain/plan";
import { PlanCard } from "@/modules/calendar/presentation/plan-card";
import { usePlans } from "@/modules/calendar/presentation/use-plans";
import { Feed } from "@/modules/feed/presentation/feed";
import { card, focusRing, pillButton } from "@/shared/presentation/app-shell";

/** Portada: el próximo plan arriba y el feed abajo. */
export function HomeView() {
  const { userId, profile } = useSession();
  const { plans, groups, error, reload } = usePlans(profile.timezone);
  const next = plans ? nextPlan(plans, userId, new Date(), profile.timezone) : null;
  const others = (plans?.length ?? 0) - (next ? 1 : 0);

  return (
    <div className="mx-auto max-w-[680px]">
      <section aria-labelledby="proximo-plan" className="mb-8">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h1 id="proximo-plan" className="text-[22px] font-semibold tracking-tight">
            Próximo plan
          </h1>
          {others > 0 ? (
            <Link href="/planes" className={`rounded text-[14px] text-muted-foreground hover:text-foreground ${focusRing}`}>
              {others === 1 ? "Otro plan" : `Otros ${others} planes`} →
            </Link>
          ) : null}
        </div>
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

      <section aria-labelledby="feed">
        <h2 id="feed" className="mb-3 text-[22px] font-semibold tracking-tight">
          Tu gente
        </h2>
        <Feed />
      </section>
    </div>
  );
}
