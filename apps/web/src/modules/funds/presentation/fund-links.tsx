"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, PiggyBank } from "lucide-react";
import type { Group } from "@/modules/groups/domain/group";
import { money } from "@/modules/trips/domain/money";
import { card, focusRing } from "@/shared/presentation/app-shell";
import type { Fund } from "../domain/fund";
import { supabaseFundRepository as repo } from "../infrastructure/supabase-fund-repository";

/** Los fondos de mis grupos, con lo que hay en cada uno. Sin fondos no muestra nada. */
export function FundLinks({ groups }: { groups: Group[] }) {
  const [funds, setFunds] = useState<(Fund & { balance: number })[]>([]);

  useEffect(() => {
    let alive = true;
    repo
      .mine()
      .then((list) => Promise.all(list.map(async (f) => repo.totals(f.id).then((t) => ({ ...f, balance: t.contributed - t.spent })))))
      // Es un atajo: si falla, la página del fondo muestra el error.
      .then((list) => alive && setFunds(list), () => {});
    return () => {
      alive = false;
    };
  }, []);

  if (funds.length === 0) return null;
  return (
    <ul className="mb-4 flex flex-col gap-3">
      {funds.map((f) => (
        <li key={f.id}>
          <Link href={`/fondo/${f.groupId}`} className={`${card} flex items-center gap-3 p-4 hover:bg-secondary ${focusRing}`}>
            <PiggyBank className="size-6 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Fondo de viajes</span>
              <span className="block truncate text-[14px] text-muted-foreground">{groups.find((g) => g.id === f.groupId)?.name}</span>
            </span>
            <span className="font-heading text-[20px] font-semibold tabular-nums">{money(f.balance)}</span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
