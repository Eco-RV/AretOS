"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMembers } from "@/modules/calendar/presentation/use-members";
import type { Group } from "@/modules/groups/domain/group";
import { isLocalDate, type LocalDate } from "@/shared/domain/local-date";
import { field, pillButton } from "@/shared/presentation/app-shell";
import { saveTrip } from "../application/trips";
import { parseMoney } from "../domain/money";
import { shiftEnd, type Trip } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";
import { Labeled } from "./labeled";

const toDate = (value: string): LocalDate | null => (isLocalDate(value) ? value : null);

/** Crea o edita un paseo. Montalo solo cuando está abierto y con los grupos cargados: de ahí salen los valores iniciales. */
export function TripDialog({ trip = null, groups, onClose, onSaved }: { trip?: Trip | null; groups: Group[]; onClose: () => void; onSaved: (id: string) => void }) {
  const [destination, setDestination] = useState(trip?.destination ?? "");
  const [description, setDescription] = useState(trip?.description ?? "");
  const [groupId, setGroupId] = useState(trip?.groupId ?? groups[0]?.id ?? "");
  const [startsOn, setStartsOn] = useState(trip?.startsOn ?? null);
  const [endsOn, setEndsOn] = useState(trip?.endsOn ?? null);
  const [saveBy, setSaveBy] = useState(trip?.saveBy ?? null);
  const [people, setPeople] = useState(trip ? String(trip.people) : "");
  const [rate, setRate] = useState(trip?.usdRate ? String(trip.usdRate) : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const members = useMembers(groupId || null).length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const usdRate = rate.trim() ? parseMoney(rate) : null;
    if (rate.trim() && usdRate === null) return setError("Revisá el tipo de cambio");
    setBusy(true);
    // Sin tocar el campo, la cantidad es la del grupo.
    const r = await saveTrip(repo, { destination, description, groupId, startsOn, endsOn, saveBy, people: people ? Number(people) : members || 2, usdRate }, trip);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onSaved(r.value);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl">{trip ? "Editar paseo" : "Nuevo paseo"}</DialogTitle>
          <DialogDescription>Las fechas pueden ser tentativas o quedar para después.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Labeled label="Destino">
            <input required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Ej. Islandia" className={field} maxLength={120} />
          </Labeled>
          {trip ? null : (
            <Labeled label="Con quiénes">
              <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={field}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Labeled>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Labeled label="Salida">
              <input
                type="date"
                value={startsOn ?? ""}
                onChange={(e) => {
                  const next = toDate(e.target.value);
                  setEndsOn(shiftEnd({ startsOn, endsOn }, next));
                  setStartsOn(next);
                }}
                className={field}
              />
            </Labeled>
            <Labeled label="Regreso">
              <input type="date" value={endsOn ?? ""} min={startsOn ?? undefined} onChange={(e) => setEndsOn(toDate(e.target.value))} className={field} />
            </Labeled>
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <Labeled label="Personas" hint="Para dividir lo compartido">
              <input type="number" min={1} max={50} value={people} onChange={(e) => setPeople(e.target.value)} placeholder={String(members || 2)} className={field} />
            </Labeled>
            <Labeled label="Ahorrar hasta" hint="Vacío: hasta la salida">
              <input type="date" value={saveBy ?? ""} max={startsOn ?? undefined} onChange={(e) => setSaveBy(toDate(e.target.value))} className={field} />
            </Labeled>
          </div>
          <Labeled label="Colones por dólar" hint="Solo si van a anotar gastos en dólares">
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className={field} />
          </Labeled>
          <Labeled label="Detalles">
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} className={`${field} h-auto min-h-20 resize-none py-3`} maxLength={1000} />
          </Labeled>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button disabled={busy} className={pillButton}>
            {busy ? "Guardando…" : "Guardar paseo"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
