"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { parseMoney } from "@/modules/trips/domain/money";
import { Labeled } from "@/modules/trips/presentation/labeled";
import type { LocalDate } from "@/shared/domain/local-date";
import { chip, field, pillButton } from "@/shared/presentation/app-shell";
import { addEntry, voidEntry } from "../application/funds";
import type { EntryKind } from "../domain/fund";
import { supabaseFundRepository as repo } from "../infrastructure/supabase-fund-repository";

type Person = { userId: string; name: string };

/** Anotar un aporte, o una salida: un gasto del fondo o una devolución. */
export function EntryDialog({ fundId, incoming, people, today, onClose, onSaved }: { fundId: string; incoming: boolean; people: Person[]; today: LocalDate; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<EntryKind>(incoming ? "in" : "out");
  const [member, setMember] = useState("");
  const [amount, setAmount] = useState("");
  const [on, setOn] = useState<string>(today);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await addEntry(repo, fundId, { kind, member: member || null, amount: parseMoney(amount), on, note }, today);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">{incoming ? "Anotar un aporte" : "Anotar una salida"}</DialogTitle>
          <DialogDescription>{kind === "out" ? "La ve todo el grupo." : "Lo ven solo esa persona y vos."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          {incoming ? null : (
            <div role="group" aria-label="Tipo de salida" className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={kind === "out"} onClick={() => setKind("out")} className={chip}>
                Gasto del fondo
              </button>
              <button type="button" aria-pressed={kind === "refund"} onClick={() => setKind("refund")} className={chip}>
                Devolución a alguien
              </button>
            </div>
          )}
          {kind === "out" ? null : (
            <Labeled label={kind === "in" ? "Quién aportó" : "A quién se le devolvió"}>
              <select required value={member} onChange={(e) => setMember(e.target.value)} className={field}>
                <option value="">Elegí a la persona</option>
                {people.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Labeled>
          )}
          <Labeled label="Monto, en colones">
            <input required inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25.000" className={field} />
          </Labeled>
          <Labeled label="Fecha">
            <input type="date" required max={today} value={on} onChange={(e) => setOn(e.target.value)} className={field} />
          </Labeled>
          <Labeled label={kind === "out" ? "En qué se gastó" : "Nota"} hint={kind === "out" ? undefined : "Opcional. Ej. SINPE, efectivo"}>
            <input required={kind === "out"} value={note} onChange={(e) => setNote(e.target.value)} className={field} maxLength={200} />
          </Labeled>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button disabled={busy} className={pillButton}>
            {busy ? "Guardando…" : "Anotar"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VoidDialog({ entryId, title, onClose, onSaved }: { entryId: string; title: string; onClose: () => void; onSaved: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await voidEntry(repo, entryId, reason);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">Anular {title}</DialogTitle>
          <DialogDescription>Deja de contar, pero queda a la vista con el motivo. Si el dato estaba mal, anotalo de nuevo después.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Labeled label="Por qué">
            <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. Eran 20.000" className={field} maxLength={200} />
          </Labeled>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button disabled={busy} className={pillButton}>
            {busy ? "Anulando…" : "Anular"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
