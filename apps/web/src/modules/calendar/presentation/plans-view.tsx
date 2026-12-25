"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { EventDialog } from "./event-dialog";
import { PlanCard } from "./plan-card";
import { usePlans } from "./use-plans";

export function PlansView() {
  const { userId, profile } = useSession();
  const tz = profile.timezone;
  const router = useRouter();
  const { plans, groups, error, reload } = usePlans(tz);
  const [open, setOpen] = useState(useSearchParams().has("nuevo"));

  // Fuera de la URL una vez abierto, para que recargar no lo vuelva a abrir.
  useEffect(() => {
    if (location.search) window.history.replaceState(null, "", "/planes");
  }, []);

  const propose = (
    <button className={pillButton} onClick={() => setOpen(true)}>
      <Plus className="size-[18px]" /> Proponer un plan
    </button>
  );

  return (
    <div className="mx-auto max-w-[680px]">
      <PageHeader title="Planes" subtitle="Del “deberíamos vernos” a una fecha." action={propose} />
      {error ? <p role="alert" className="mb-4 text-destructive">{error}</p> : null}
      {plans === null ? (
        error ? null : <div className={`${card} h-52 animate-pulse`} />
      ) : plans.length === 0 ? (
        <div className={`${card} px-6 py-12 text-center`}>
          <p className="text-lg font-semibold">No hay planes a la vista</p>
          <p className="mx-auto mt-2 max-w-sm text-muted-foreground">Un básquet, un cumpleaños, una salida: ponele fecha y mandale el enlace a tu gente.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {plans.map((e) => (
            <li key={e.id}>
              <PlanCard event={e} me={userId} groups={groups ?? []} timeZone={tz} onChanged={reload} />
            </li>
          ))}
        </ul>
      )}
      {open && groups ? (
        <EventDialog
          plan
          date={toLocalDate(new Date(), tz)}
          groups={groups}
          timeZone={tz}
          onClose={() => setOpen(false)}
          onSaved={(id) => router.push(`/planes/${id}`)}
        />
      ) : null}
    </div>
  );
}
