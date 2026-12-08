"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isoDate, workoutKinds, type WorkoutKind } from "@/lib/sample";
import { addWorkout } from "@/lib/workouts";

const presets = [20, 30, 45, 60];

// Se abre con ?entreno=nuevo para que cualquier botón de la app lo pueda llamar con un enlace.
export function WorkoutDialog({ onSaved }: { onSaved?: (minutes: number) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const open = params.get("entreno") === "nuevo";

  const [kind, setKind] = useState<WorkoutKind>("correr");
  const [minutes, setMinutes] = useState("30");
  const [detail, setDetail] = useState("");

  const close = () => router.replace(pathname, { scroll: false });
  const mins = Number(minutes);
  const valid = Number.isFinite(mins) && mins >= 1 && mins <= 600;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    addWorkout({ kind, minutes: Math.round(mins), detail: detail.trim() || undefined, date: isoDate(new Date()) });
    onSaved?.(Math.round(mins));
    setDetail("");
    close();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="border-border bg-background sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Registrar entreno</DialogTitle>
          <DialogDescription>Suma a tu movimiento de hoy y a la misión del día.</DialogDescription>
        </DialogHeader>

        <form onSubmit={save} className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Qué hiciste</legend>
            <div className="flex flex-wrap gap-2">
              {workoutKinds.map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  aria-pressed={kind === k.kind}
                  onClick={() => setKind(k.kind)}
                  className="rounded-full border border-border px-4 py-1.5 text-[15px] transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-pressed:border-brand aria-pressed:bg-brand/15 aria-pressed:text-brand"
                >
                  {k.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="minutes">Minutos</Label>
            <div className="flex items-center gap-2">
              <Input
                id="minutes"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))}
                className="w-24 tabular-nums"
                aria-invalid={!valid}
              />
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setMinutes(String(p))}
                  className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="detail">Detalle (opcional)</Label>
            <Input id="detail" placeholder="5 km, pierna, partido con el equipo…" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={60} />
          </div>

          <button
            type="submit"
            disabled={!valid}
            className="h-11 rounded-full bg-foreground text-[15px] font-semibold text-background shadow-[0_0_24px_-6px_var(--brand)] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Guardar entreno
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
