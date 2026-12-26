"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { chip, field, ghostButton, pillButton } from "@/shared/presentation/app-shell";
import { saveCost } from "../application/trips";
import { costCategories, type Cost, type CostCategory, type CostSplit, type Currency } from "../domain/estimate";
import { parseMoney } from "../domain/money";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";
import { Labeled } from "./labeled";

export function CostDialog({ tripId, cost, today, onClose, onSaved }: { tripId: string; cost: Cost | null; today: LocalDate; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = useState<CostCategory>(cost?.category ?? "lodging");
  const [label, setLabel] = useState(cost?.label ?? "");
  const [amount, setAmount] = useState(cost ? String(cost.amount) : "");
  const [currency, setCurrency] = useState<Currency>(cost?.currency ?? "CRC");
  const [split, setSplit] = useState<CostSplit>(cost?.split ?? "person");
  const [link, setLink] = useState(cost?.link ?? "");
  const [pricedOn, setPricedOn] = useState<string>(cost?.pricedOn ?? today);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseMoney(amount);
    if (value === null) return setError("Revisá el monto");
    setBusy(true);
    const r = await saveCost(repo, tripId, { category, label, amount: value, currency, split, link, pricedOn: isLocalDate(pricedOn) ? pricedOn : today }, cost);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved();
    onClose();
  }

  async function remove() {
    if (!cost || !confirm(`¿Borrar “${cost.label}”?`)) return;
    setBusy(true);
    try {
      await repo.removeCost(cost.id);
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">{cost ? "Editar gasto" : "Nuevo gasto"}</DialogTitle>
          <DialogDescription>Es un estimado: anotá el precio que encontraste y de dónde salió.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
            {costCategories.map((c) => (
              <button key={c.value} type="button" aria-pressed={category === c.value} onClick={() => setCategory(c.value)} className={chip}>
                {c.label}
              </button>
            ))}
          </div>
          <Labeled label="Qué es">
            <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej. Habitación doble, 2 noches" className={field} maxLength={120} />
          </Labeled>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <Labeled label="Monto">
              <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
            </Labeled>
            <div role="group" aria-label="Moneda" className="flex h-12 items-center gap-2">
              {(["CRC", "USD"] as const).map((c) => (
                <button key={c} type="button" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={chip}>
                  {c === "CRC" ? "₡ Colones" : "$ Dólares"}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Cómo se paga" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={split === "person"} onClick={() => setSplit("person")} className={chip}>
              Por persona
            </button>
            <button type="button" aria-pressed={split === "shared"} onClick={() => setSplit("shared")} className={chip}>
              Se divide entre todos
            </button>
          </div>
          <Labeled label="Enlace" hint="Opcional">
            <input inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} className={field} maxLength={500} />
          </Labeled>
          <Labeled label="Precio visto el">
            <input type="date" required value={pricedOn} onChange={(e) => setPricedOn(e.target.value)} className={field} />
          </Labeled>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button disabled={busy} className={pillButton}>
            {busy ? "Guardando…" : "Guardar gasto"}
          </button>
          {cost ? (
            <button type="button" disabled={busy} onClick={remove} className={`${ghostButton} text-destructive`}>
              <Trash2 className="size-4" /> Borrar gasto
            </button>
          ) : null}
        </form>
      </DialogContent>
    </Dialog>
  );
}
