"use client";

import { useState } from "react";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import type { LocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton } from "@/shared/presentation/app-shell";
import { costCategories, costPerPerson, type Cost, type Estimate } from "../domain/estimate";
import { linkHost } from "@/shared/domain/link";
import { money } from "../domain/money";
import { goingOn, longDate, type Trip } from "../domain/trip";
import { CostDialog } from "./cost-dialog";

export function TripCosts({ trip, costs, total, me, manages, today, onChanged }: { trip: Trip; costs: Cost[]; total: Estimate; me: string; manages: boolean; today: LocalDate; onChanged: () => void }) {
  const [editing, setEditing] = useState<Cost | "new" | null>(null);
  const going = goingOn(trip).length;
  const shared = costs.some((c) => c.split === "shared");

  return (
    <section aria-labelledby="gastos">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h2 id="gastos" className="text-[24px] font-semibold">
          Cuánto cuesta
        </h2>
        <button type="button" onClick={() => setEditing("new")} className={ghostButton}>
          <Plus className="size-4" /> Agregar gasto
        </button>
      </div>
      <div className={`${card} p-5`}>
        {total.status === "ready" ? (
          <>
            <p className="text-muted-foreground">Por persona</p>
            <p className="font-heading text-[44px] leading-tight font-semibold tabular-nums">{money(total.perPerson)}</p>
            {trip.usdRate ? <p className="text-[14px] text-muted-foreground">Unos {money(Math.round(total.perPerson / trip.usdRate), "USD")}, con el dólar a {money(trip.usdRate)}</p> : null}
          </>
        ) : total.status === "missing-rate" ? (
          <p>Hay gastos en dólares. Falta anotar el tipo de cambio en Editar para sumar todo.</p>
        ) : (
          <p className="text-muted-foreground">Agregá vuelos, estadía o comida y acá sale cuánto necesita cada quien.</p>
        )}
        {shared ? (
          <p className="mt-2 text-[14px] text-muted-foreground">
            Lo compartido se divide entre {trip.people}.{going !== trip.people ? ` Por ahora ${going === 1 ? "va 1" : `van ${going}`}.` : ""}
          </p>
        ) : null}

        {costCategories.map(({ value, label }) => {
          const mine = costs.filter((c) => c.category === value);
          if (mine.length === 0) return null;
          return (
            <div key={value} className="mt-5">
              <h3 className="text-[15px] font-semibold">{label}</h3>
              <ul className="divide-y divide-border">
                {mine.map((c) => {
                  const share = costPerPerson(c, trip);
                  return (
                    <li key={c.id} className="flex items-start gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="break-words">{c.label}</p>
                        <p className="text-[14px] text-muted-foreground">
                          {money(c.amount, c.currency)} {c.split === "shared" ? "entre todos" : "por persona"} · {longDate(c.pricedOn)}
                        </p>
                        {c.link ? (
                          <a href={c.link} target="_blank" rel="noopener noreferrer" className={`inline-flex max-w-full items-center gap-1 rounded text-[14px] underline underline-offset-4 ${focusRing}`}>
                            <span className="truncate">{linkHost(c.link)}</span> <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                          </a>
                        ) : null}
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums">{share === null ? "—" : money(share)}</p>
                      {c.author === me || manages ? (
                        <button type="button" aria-label={`Editar ${c.label}`} onClick={() => setEditing(c)} className={`-mt-1 rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground ${focusRing}`}>
                          <Pencil className="size-4" />
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {editing ? <CostDialog tripId={trip.id} cost={editing === "new" ? null : editing} today={today} onClose={() => setEditing(null)} onSaved={onChanged} /> : null}
    </section>
  );
}
