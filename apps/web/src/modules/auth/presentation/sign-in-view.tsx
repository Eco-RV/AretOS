"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { field, pillButton } from "@/shared/presentation/app-shell";
import { Logotype, LogoTile } from "@/shared/presentation/logo";
import { supabase, supabaseConfigured } from "@/shared/infrastructure/supabase/client";
import { inviteInPath, normalizeEmail, normalizeInvite, safeNext } from "../application/auth";
import { supabaseAuth } from "../infrastructure/supabase-auth";

export function SignInView() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("siguiente"));
  const invited = inviteInPath(next);
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState(params.get("invitacion") ?? "");
  const [isNew, setIsNew] = useState(Boolean(params.get("invitacion")));
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = supabase();
    client.auth.getSession().then(({ data }) => data.session && router.replace(next));
    const { data: sub } = client.auth.onAuthStateChange((event) => event === "SIGNED_IN" && router.replace(next));
    return () => sub.subscription.unsubscribe();
  }, [router, next]);

  if (!supabaseConfigured) {
    return (
      <Frame>
        <h1 className="text-2xl font-semibold">Falta conectar Supabase</h1>
        <p className="mt-3 text-muted-foreground">
          Agregá <code className="text-foreground">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
          <code className="text-foreground">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> en <code className="text-foreground">apps/web/.env.local</code> y
          reiniciá el servidor.
        </p>
      </Frame>
    );
  }

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const mail = normalizeEmail(email);
    if (!mail) return setError("Revisá el correo.");
    // Con enlace no se pregunta: a quien ya tiene cuenta, el código no le cambia nada.
    const inv = invited ?? (isNew ? normalizeInvite(invite) : null);
    if (isNew && !inv) return setError("Necesitás un código de invitación.");
    setBusy(true);
    try {
      await supabaseAuth.requestCode(mail, inv, `${location.origin}${next}`);
      setStep("code");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await supabaseAuth.verifyCode(normalizeEmail(email) ?? email, code);
      router.replace(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Frame>
      <h1 className="text-[32px] leading-tight font-semibold">{step === "code" ? "Revisá tu correo" : invited ? "Te invitaron a Aret" : "Entrar a Aret"}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">
        {step === "email"
          ? invited
            ? "Para planear paseos con tu gente. Poné tu correo y entrás directo, sin contraseña."
            : "Paseos con tu gente. Aret es solo por invitación."
          : `Te mandamos un código a ${email}. También podés abrir el enlace del correo.`}
      </p>

      {step === "email" ? (
        <form onSubmit={requestCode} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Correo
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="tu@correo.com" />
          </label>
          {invited ? null : <label className="flex items-center gap-2 text-[14px] text-muted-foreground">
            <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="size-4 accent-[var(--brand)]" />
            Es mi primera vez: tengo un código de invitación
          </label>}
          {isNew && !invited ? (
            <label className="flex flex-col gap-2 text-sm font-medium">
              Código de invitación
              <input value={invite} onChange={(e) => setInvite(e.target.value)} className={`${field} font-mono tracking-widest uppercase`} placeholder="A1B2C3D4" />
            </label>
          ) : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button type="submit" disabled={busy} className={`${pillButton} justify-center`}>
            {busy ? "Enviando…" : "Enviarme el código"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Código
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className={`${field} text-center font-mono text-2xl tracking-[0.4em]`}
              placeholder="000000"
            />
          </label>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <button type="submit" disabled={busy || code.length < 6} className={`${pillButton} justify-center`}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
          <button type="button" onClick={() => setStep("email")} className="text-sm text-muted-foreground hover:text-foreground">
            Usar otro correo
          </button>
        </form>
      )}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-[420px] rounded-3xl bg-card p-7 shadow-card">
        <div className="mb-7 flex items-center gap-3">
          <LogoTile className="size-11" />
          <Logotype />
        </div>
        {children}
      </div>
    </main>
  );
}
