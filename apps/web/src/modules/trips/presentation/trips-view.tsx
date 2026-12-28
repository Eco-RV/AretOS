"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import { FundLinks } from "@/modules/funds/presentation/fund-links";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, focusRing, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { longDate, sortTrips } from "../domain/trip";
import { TripCard } from "./trip-card";
import { TripDialog } from "./trip-dialog";
import { useTrips } from "./use-trips";

export function TripsView() {
  const { userId, profile } = useSession();
  const router = useRouter();
  const { trips, groups, error, reload } = useTrips();
  const [open, setOpen] = useState(useSearchParams().has("nuevo"));
  const today = toLocalDate(new Date(), profile.timezone);
  const { upcoming, past } = sortTrips(trips ?? [], today);

  // Fuera de la URL una vez abierto, para que recargar no lo vuelva a abrir.
  useEffect(() => {
    if (location.search) window.history.replaceState(null, "", "/paseos");
  }, []);

  if (groups?.length === 0) {
    return (
      <div>
        <PageHeader title="Paseos" />
        <div className={`${card} px-6 py-12 text-center`}>
          <p className="text-lg font-semibold">Primero, tu gente</p>
          <p className="mx-auto mt-2 mb-5 max-w-sm text-muted-foreground">Un paseo se planea con un grupo. Creá uno o unite con un código.</p>
          <Link href="/grupos" className={pillButton}>
            Ir a Grupos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Paseos"
        subtitle="Cuánto cuesta, cuánto ahorra cada quien y qué van a hacer."
        action={
          <button className={pillButton} onClick={() => setOpen(true)}>
            <Plus className="size-[18px]" /> Proponer un paseo
          </button>
        }
      />
      {error ? <p role="alert" className="mb-4 text-destructive">{error}</p> : null}
      <FundLinks groups={groups ?? []} />
      {trips === null ? (
        error ? null : <div className={`${card} h-52 animate-pulse`} />
      ) : upcoming.length === 0 ? (
        <div className={`${card} px-6 py-12 text-center`}>
          <p className="text-lg font-semibold">¿A dónde van?</p>
          <p className="mx-auto mt-2 max-w-sm text-muted-foreground">Un hotel todo incluido, un viaje largo o un fin de semana: proponelo y armen los números entre todos.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {upcoming.map((t) => (
            <li key={t.id}>
              <TripCard linked trip={t} me={userId} groups={groups ?? []} today={today} onChanged={reload} />
            </li>
          ))}
        </ul>
      )}
      {past.length ? (
        <section aria-labelledby="pasados" className="mt-8">
          <h2 id="pasados" className="mb-2.5 text-[20px] font-semibold">
            Donde ya fueron
          </h2>
          <ul className={`${card} divide-y divide-border overflow-hidden`}>
            {past.map((t) => (
              <li key={t.id}>
                <Link href={`/paseos/${t.id}`} className={`flex flex-wrap items-baseline justify-between gap-x-4 p-4 hover:bg-secondary ${focusRing}`}>
                  <span className="font-semibold break-words">{t.destination}</span>
                  <span className="text-[14px] text-muted-foreground">{longDate(t.startsOn!)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {open && groups ? <TripDialog groups={groups} onClose={() => setOpen(false)} onSaved={(id) => router.push(`/paseos/${id}`)} /> : null}
    </div>
  );
}
