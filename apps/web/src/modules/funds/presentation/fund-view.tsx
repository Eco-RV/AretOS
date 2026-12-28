"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { useSession } from "@/modules/auth/presentation/session";
import type { Group, Member } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { money } from "@/modules/trips/domain/money";
import { longDate } from "@/modules/trips/domain/trip";
import { toLocalDate } from "@/shared/domain/local-date";
import { card, focusRing, ghostButton, PageHeader, pillButton } from "@/shared/presentation/app-shell";
import { Avatar } from "@/shared/presentation/avatar";
import { contributors, givenBy, type Entry, type Fund, type FundTotals } from "../domain/fund";
import { supabaseFundRepository as repo } from "../infrastructure/supabase-fund-repository";
import { EntryDialog, VoidDialog } from "./entry-dialog";

type Data = { group: Group; members: Member[]; fund: Fund | null; totals: FundTotals; entries: Entry[] };

const kindLabel = { in: "Aporte", refund: "Devolución", out: "Gasto" } as const;

function EntryRow({ entry, title, onVoid }: { entry: Entry; title: string; onVoid?: () => void }) {
  const gone = entry.voided !== null;
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className={`font-medium break-words ${gone ? "text-muted-foreground line-through" : ""}`}>{title}</p>
        <p className="text-[14px] break-words text-muted-foreground">
          {longDate(entry.on)}
          {entry.kind !== "out" && entry.note ? ` · ${entry.note}` : ""}
        </p>
        {gone ? <p className="text-[14px] break-words">Anulado: {entry.voided}</p> : null}
        {onVoid && !gone ? (
          <button type="button" onClick={onVoid} aria-label={`Anular ${title}`} className={`mt-1 rounded py-1 text-[14px] text-muted-foreground underline underline-offset-4 hover:text-foreground ${focusRing}`}>
            Anular
          </button>
        ) : null}
      </div>
      <p className={`shrink-0 font-semibold tabular-nums ${gone ? "text-muted-foreground line-through" : ""}`}>
        {entry.kind === "in" ? "" : "−"}
        {money(entry.amount)}
      </p>
    </li>
  );
}

function Section({ id, title, aside, children }: { id: string; title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${card} p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={id} className="text-[20px] font-semibold">{title}</h2>
        {aside ? <p className="font-heading text-[20px] font-semibold tabular-nums">{aside}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function FundView() {
  const { grupo } = useParams<{ grupo: string }>();
  const { userId, profile } = useSession();
  const [data, setData] = useState<Data | "none" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<"in" | "out" | null>(null);
  const [voiding, setVoiding] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const today = toLocalDate(new Date(), profile.timezone);

  const load = useCallback(async () => {
    try {
      const group = (await supabaseGroupRepository.mine()).find((g) => g.id === grupo);
      if (!group) return setData("none");
      const [members, fund] = await Promise.all([supabaseGroupRepository.members(grupo), repo.byGroup(grupo)]);
      const [totals, entries] = fund ? await Promise.all([repo.totals(fund.id), repo.entries(fund.id)]) : [{ contributed: 0, spent: 0 }, []];
      setData({ group, members, fund, totals, entries });
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [grupo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    load();
  }, [load]);

  const loaded = data && data !== "none" ? data : null;
  const people = loaded ? contributors(loaded.members.map((m) => m.userId), loaded.entries) : [];
  const profiles = useProfiles([...people.map((p) => p.userId), ...(loaded ? [loaded.fund?.custodian ?? loaded.group.owner] : [])]);
  const name = (id: string) => (id === userId ? "Vos" : profiles.get(id)?.displayName || profiles.get(id)?.handle || "…");

  if (data === "none") {
    return (
      <div className={`${card} px-6 py-12 text-center`}>
        <p className="text-lg font-semibold">No encontramos este fondo</p>
        <p className="mx-auto mt-2 mb-5 max-w-sm text-muted-foreground">Puede que ya no estés en el grupo.</p>
        <Link href="/grupos" className={pillButton}>Ir a Grupos</Link>
      </div>
    );
  }
  if (!loaded) {
    return error ? <p role="alert" className="text-destructive">{error}</p> : <div className={`${card} h-60 animate-pulse`} aria-busy="true" aria-label="Cargando" />;
  }

  const { group, fund, totals, entries } = loaded;
  const header = <PageHeader title="Fondo de viajes" subtitle={group.name} />;
  const alert = error ? <p role="alert" className="mb-4 text-destructive">{error}</p> : null;

  if (!fund) {
    return (
      <div>
        {header}
        {alert}
        <div className={`${card} flex max-w-xl flex-col gap-4 p-6`}>
          <p className="text-lg font-semibold">Un ahorro común, aunque todavía no sepan a dónde van</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted-foreground">
            <li>Una sola persona guarda la plata y anota.</li>
            <li>Todos ven el total y en qué se gasta.</li>
            <li>Cada quien ve sus propios aportes; solo quien guarda la plata ve los de todos.</li>
            <li>Aret lleva la cuenta: no guarda ni mueve plata.</li>
          </ul>
          {group.owner === userId ? (
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await repo.open(group.id);
                  await load();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
              className={pillButton}
            >
              Abrir el fondo: yo guardo la plata
            </button>
          ) : (
            <p>Lo abre {name(group.owner)}, que creó el grupo.</p>
          )}
        </div>
      </div>
    );
  }

  const keeper = fund.custodian === userId;
  const mine = entries.filter((e) => e.member === userId);
  const spent = entries.filter((e) => e.kind === "out");

  return (
    <div>
      {header}
      {alert}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <section aria-label="Total" className={`${card} flex flex-col gap-3 p-5`}>
          <div>
            <p className="text-muted-foreground">Hay en el fondo</p>
            <p className="font-heading text-[44px] leading-tight font-semibold break-words tabular-nums">{money(totals.contributed - totals.spent)}</p>
            <p className="text-[14px] text-muted-foreground tabular-nums">
              Aportado {money(totals.contributed)} · Gastado {money(totals.spent)}
            </p>
          </div>
          <p className="text-[15px]">{keeper ? "Vos guardás la plata y anotás." : `La plata la guarda ${name(fund.custodian)}, que también anota.`}</p>
          {keeper ? (
            <div className="flex flex-wrap gap-2">
              <button className={pillButton} onClick={() => setAdding("in")}>
                <Plus className="size-[18px]" /> Anotar aporte
              </button>
              <button className={ghostButton} onClick={() => setAdding("out")}>
                <Minus className="size-[18px]" /> Anotar salida
              </button>
            </div>
          ) : null}
          <p className="border-t border-border pt-3 text-[14px] text-muted-foreground">
            {keeper ? "El grupo ve el total y los gastos, no quién aportó cuánto." : "Los demás no ven tus aportes, solo quien guarda la plata."} Como el total cambia con cada aporte, en un grupo chico alguien podría deducir uno.
          </p>
        </section>

        {keeper ? (
          <Section id="personas" title="Por persona">
            <ul className="mt-2 divide-y divide-border">
              {people.map((p) => (
                <li key={p.userId} className="flex items-center gap-3 py-2.5">
                  <Avatar profile={profiles.get(p.userId)} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{name(p.userId)}</span>
                  <span className="font-semibold tabular-nums">{money(p.given)}</span>
                </li>
              ))}
            </ul>
          </Section>
        ) : (
          <Section id="mios" title="Tus aportes" aside={money(givenBy(entries, userId))}>
            {mine.length ? (
              <ul className="mt-2 divide-y divide-border">
                {mine.map((e) => (
                  <EntryRow key={e.id} entry={e} title={kindLabel[e.kind]} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-muted-foreground">Cuando des plata, {name(fund.custodian)} la anota y la ves acá.</p>
            )}
            <p className="mt-2 text-[14px] text-muted-foreground">Si algo no coincide, avisale a {name(fund.custodian)}. Nada se borra: lo anulado queda a la vista.</p>
          </Section>
        )}

        <Section id="movimientos" title={keeper ? "Movimientos" : "En qué se gastó"}>
          {(keeper ? entries : spent).length ? (
            <ul className="mt-2 divide-y divide-border">
              {(keeper ? entries : spent).map((e) => (
                <EntryRow key={e.id} entry={e} title={e.member ? `${kindLabel[e.kind]} · ${name(e.member)}` : e.note} onVoid={keeper ? () => setVoiding(e) : undefined} />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted-foreground">{keeper ? "Todavía no hay nada anotado." : "Todavía no se gastó nada."}</p>
          )}
        </Section>
      </div>
      {adding ? (
        <EntryDialog fundId={fund.id} incoming={adding === "in"} today={today} people={people.filter((p) => adding === "out" ? p.given > 0 : loaded.members.some((m) => m.userId === p.userId)).map((p) => ({ userId: p.userId, name: name(p.userId) }))} onClose={() => setAdding(null)} onSaved={load} />
      ) : null}
      {voiding ? <VoidDialog entryId={voiding.id} title={`${kindLabel[voiding.kind].toLowerCase()} de ${money(voiding.amount)}`} onClose={() => setVoiding(null)} onSaved={load} /> : null}
    </div>
  );
}
