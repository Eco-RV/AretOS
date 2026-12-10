"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, Mail, Wallet } from "lucide-react";
import { CavosGate, useCavosAccount } from "@/components/cavos";
import { Shell } from "@/components/shell";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { config } from "@/lib/config";
import { useGithubLogin } from "@/lib/github";
import {
  claimPrize,
  connectWallet,
  createChallenge,
  disconnectWallet,
  formatAmount,
  isWinner,
  shortAddress,
  tokenSymbol,
  useChallenges,
  useWalletAddress,
  type OnchainChallenge,
} from "@/lib/stellar";

const pill =
  "inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50";

function WalletBar({ address }: { address: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const cavos = useCavosAccount();

  if (!address && cavos.address) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">Cuenta conectada{cavos.email ? ` como ${cavos.email}` : ""}</p>
          <p className="text-[13px] text-muted-foreground">{shortAddress(cavos.address)} en Stellar testnet, creada con Cavos. Los premios llegan acá.</p>
        </div>
        <button className={`${pill} border border-border hover:bg-accent`} onClick={cavos.logout}>
          Salir
        </button>
      </section>
    );
  }

  const shownError = error ?? (address ? undefined : cavos.error ?? undefined);
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">{address ? "Wallet conectada" : "Conectá tu wallet"}</p>
        <p className="text-[13px] text-muted-foreground">
          {address
            ? `${shortAddress(address)} en Stellar testnet`
            : cavos.enabled
              ? "Para cobrar premios alcanza con Google o email. Para crear retos, usá una wallet."
              : "Para crear retos o recibir premios."}
        </p>
        {shownError ? <p className="mt-1 text-[13px] text-destructive">{shownError}</p> : null}
      </div>
      {address ? (
        <button className={`${pill} border border-border hover:bg-accent`} onClick={() => disconnectWallet()}>
          Desconectar
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {cavos.enabled ? (
            <button className={`${pill} border border-border hover:bg-accent`} disabled={cavos.preparing} onClick={cavos.open}>
              {cavos.preparing ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
              {cavos.preparing ? "Creando tu cuenta…" : "Google o email"}
            </button>
          ) : null}
          <button
            className={`${pill} bg-foreground text-background`}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(undefined);
              try {
                await connectWallet();
              } catch (e) {
                setError(e instanceof Error ? e.message : "No se conectó la wallet.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Wallet className="size-4" />}
            Conectar wallet
          </button>
        </div>
      )}
    </section>
  );
}

function CreateDialog({ open, onOpenChange, sponsor, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; sponsor: string | null; onCreated: () => void }) {
  const [title, setTitle] = useState("30 días de commits y 3 entrenos por semana");
  const [prize, setPrize] = useState("100");
  const [winners, setWinners] = useState("3");
  const [days, setDays] = useState("30");
  const [status, setStatus] = useState<{ busy?: boolean; error?: string; hash?: string }>({});

  const valid = title.trim().length >= 4 && Number(prize) > 0 && Number(winners) >= 1 && Number(days) >= 1;
  const total = Number(prize) * Number(winners);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sponsor || !valid) return;
    setStatus({ busy: true });
    try {
      const { hash } = await createChallenge({
        sponsor,
        title: title.trim(),
        prize: Number(prize),
        maxWinners: Number(winners),
        days: Number(days),
      });
      setStatus({ hash });
      onCreated();
    } catch (err) {
      setStatus({ error: err instanceof Error ? err.message : "La wallet no firmó la transacción." });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setStatus({}); }}>
      <DialogContent className="border-border bg-background sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Crear reto</DialogTitle>
          <DialogDescription>El premio queda depositado en el contrato y se paga solo a quien cumpla la meta.</DialogDescription>
        </DialogHeader>

        {status.hash ? (
          <div className="flex flex-col gap-3">
            <p className="text-[15px]">Reto creado. El premio ya está en el contrato.</p>
            <a href={`${config.explorer}/tx/${status.hash}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[15px] text-brand hover:underline">
              Ver la transacción <ExternalLink className="size-4" />
            </a>
            <button className={`${pill} bg-foreground text-background`} onClick={() => onOpenChange(false)}>
              Listo
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Meta del reto</Label>
              <Input id="title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="prize">Premio (XLM)</Label>
                <Input id="prize" inputMode="decimal" value={prize} onChange={(e) => setPrize(e.target.value.replace(/[^\d.]/g, ""))} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="winners">Ganadores</Label>
                <Input id="winners" inputMode="numeric" value={winners} onChange={(e) => setWinners(e.target.value.replace(/\D/g, ""))} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="days">Días</Label>
                <Input id="days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
              </div>
            </div>
            <p className="text-[13px] text-muted-foreground">
              Vas a depositar {Number.isFinite(total) ? total.toLocaleString("es-CR") : 0} XLM. Aret cobra 2.5% de cada premio pagado.
            </p>
            {status.error ? <p className="text-[13px] text-destructive">{status.error}</p> : null}
            <button type="submit" disabled={!sponsor || !valid || status.busy} className={`${pill} h-11 bg-foreground text-background shadow-[0_0_24px_-6px_var(--brand)]`}>
              {status.busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {sponsor ? (status.busy ? "Esperando la firma…" : "Firmar y depositar") : "Conectá tu wallet primero"}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChallengeItem({ c, wallet, github, onPaid }: { c: OnchainChallenge; wallet: string | null; github: string | null; onPaid: () => void }) {
  const [won, setWon] = useState<boolean | null>(null);
  const [claim, setClaim] = useState<{ busy?: boolean; error?: string; explorer?: string; amount?: string }>({});
  const symbol = tokenSymbol(c.token);
  const [now] = useState(() => Date.now());
  const secondsLeft = Number(c.deadline) - now / 1000;
  const daysLeft = Math.ceil(secondsLeft / 86_400);
  const open = secondsLeft > 0 && c.winners < c.max_winners && !c.refunded;
  const isSponsor = wallet === c.sponsor;
  const cavos = useCavosAccount();

  useEffect(() => {
    if (!wallet) return;
    let alive = true;
    isWinner(c.id, wallet).then((w) => alive && setWon(w)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [c.id, wallet, claim.explorer]);

  async function doClaim() {
    if (!wallet || !github) return;
    setClaim({ busy: true });
    try {
      const r = await claimPrize(c.id, wallet, github);
      setClaim({ explorer: r.payout.explorer, amount: formatAmount(BigInt(r.payout.payout)) });
      onPaid();
    } catch (e) {
      setClaim({ error: e instanceof Error ? e.message : "No se pudo cobrar." });
    }
  }

  return (
    <li id={`reto-${c.id}`} className="px-4 py-4">
      <p className="text-[13px] text-muted-foreground">
        Reto #{c.id}, patrocina {isSponsor ? "tu wallet" : shortAddress(c.sponsor)}
      </p>
      <h3 className="mt-0.5 text-[17px] leading-snug font-semibold">{c.title}</h3>
      <p className="mt-1 text-[15px] text-muted-foreground">
        <span className="font-semibold text-brand">
          {formatAmount(c.prize)} {symbol}
        </span>{" "}
        por persona, {c.winners} de {c.max_winners} cobrados, {secondsLeft > 0 ? `cierra en ${daysLeft} ${daysLeft === 1 ? "día" : "días"}` : "cerrado"}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {claim.explorer || won ? (
          <span className="inline-flex items-center gap-2 text-[15px] text-brand">
            {claim.amount ? `Cobraste ${claim.amount} ${symbol}.` : "Ya cobraste este reto."}
            {claim.explorer ? (
              <a href={claim.explorer} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                Ver pago <ExternalLink className="size-4" />
              </a>
            ) : null}
          </span>
        ) : open && !isSponsor ? (
          <button
            className={`${pill} bg-foreground text-background shadow-[0_0_20px_-6px_var(--brand)]`}
            disabled={!wallet || !github || claim.busy}
            onClick={doClaim}
          >
            {claim.busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {claim.busy ? "Verificando tu racha…" : "Cobrar premio"}
          </button>
        ) : null}
        {open && !isSponsor && !(claim.explorer || won) && (!wallet || !github) ? (
          <span className="text-[13px] text-muted-foreground">
            {!github ? (
              <>
                Primero <Link href="/labs" className="text-brand hover:underline">conectá tu GitHub</Link>.
              </>
            ) : (
              cavos.enabled ? "Conectá una wallet o entrá con Google o email para recibir el premio." : "Conectá tu wallet para recibir el premio."
            )}
          </span>
        ) : null}
        {claim.error ? <span className="text-[13px] text-destructive">{claim.error}</span> : null}
      </div>
    </li>
  );
}

export function RetosView() {
  return (
    <CavosGate>
      <Retos />
    </CavosGate>
  );
}

function Retos() {
  const wallet = useWalletAddress();
  const cavos = useCavosAccount();
  const payout = wallet ?? cavos.address;
  const github = useGithubLogin();
  const { items, loading, error, reload } = useChallenges();
  const [creating, setCreating] = useState(false);

  return (
    <Shell
      active="/labs/retos"
      title="Retos"
      aside={
        <section className="rounded-2xl border border-border p-4">
          <h2 className="text-xl font-semibold tracking-tight">Cómo funciona</h2>
          <ol className="mt-3 flex flex-col gap-3 text-[15px] text-muted-foreground">
            <li>Un patrocinador deposita el premio en un contrato de Stellar.</li>
            <li>Vos cumplís la meta con tus commits y tus entrenos.</li>
            <li>Aret verifica tu racha en GitHub y el contrato te paga al instante.</li>
          </ol>
          <a href={`${config.explorer}/contract/${config.contractId}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-[15px] text-brand hover:underline">
            Ver el contrato <ExternalLink className="size-4" />
          </a>
        </section>
      }
    >
      <WalletBar address={wallet} />

      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="text-[15px] text-muted-foreground">{loading ? "Leyendo el contrato…" : `${items.length} ${items.length === 1 ? "reto" : "retos"} en el contrato`}</p>
        <button className={`${pill} border border-brand/60 text-brand hover:bg-brand/10`} onClick={() => setCreating(true)}>
          Crear reto
        </button>
      </div>

      {error ? <p className="px-4 py-4 text-[15px] text-destructive">No se pudieron leer los retos: {error}</p> : null}

      <ol className="divide-y divide-border">
        {items.map((c) => (
          <ChallengeItem key={c.id} c={c} wallet={payout} github={github} onPaid={reload} />
        ))}
      </ol>

      <CreateDialog open={creating} onOpenChange={setCreating} sponsor={wallet} onCreated={reload} />
    </Shell>
  );
}
