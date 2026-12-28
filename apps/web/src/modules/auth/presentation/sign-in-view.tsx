"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { field, pillButton } from "@/shared/presentation/app-shell";
import { supabase, supabaseConfigured } from "@/shared/infrastructure/supabase/client";
import { inviteInPath, normalizeEmail, normalizeInvite, PasswordNotSaved, passwordPath, passwordProblem, safeNext } from "../application/auth";
import { supabaseAuth } from "../infrastructure/supabase-auth";
import { AuthFrame, FormError, PasswordField, textButton } from "./auth-fields";

/** entrar: correo y contraseña · crear: cuenta nueva · codigo: entrar sin contraseña · olvide: código y contraseña nueva */
type Mode = "entrar" | "crear" | "codigo" | "olvide";

const copy: Record<Mode, { title: string; text: string; submit: string; busy: string }> = {
  entrar: { title: "Entrar a Aret", text: "Paseos con tu gente. Aret es solo por invitación.", submit: "Entrar", busy: "Entrando…" },
  crear: { title: "Creá tu cuenta", text: "Te mandamos un código al correo, solo esta vez. Después entrás con tu contraseña.", submit: "Crear mi cuenta", busy: "Creando…" },
  codigo: { title: "Entrar con un código", text: "Te mandamos un código al correo. No hace falta contraseña.", submit: "Enviarme el código", busy: "Enviando…" },
  olvide: { title: "Poné una contraseña nueva", text: "Te mandamos un código al correo y elegís otra.", submit: "Enviarme el código", busy: "Enviando…" },
};

export function SignInView() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("siguiente"));
  const invited = inviteInPath(next);
  const [mode, setMode] = useState<Mode>(params.get("modo") === "olvide" ? "olvide" : invited || params.get("invitacion") ? "crear" : "entrar");
  const [step, setStep] = useState<"form" | "code">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState(params.get("invitacion") ?? "");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Mientras se verifica un código, la salida la decide verify(): falta guardar la contraseña.
  const verifying = useRef(false);
  const target = mode === "olvide" ? passwordPath(next) : next;

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = supabase();
    client.auth.getSession().then(({ data }) => data.session && !verifying.current && router.replace(target));
    const { data: sub } = client.auth.onAuthStateChange((event) => event === "SIGNED_IN" && !verifying.current && router.replace(target));
    return () => sub.subscription.unsubscribe();
  }, [router, target]);

  // Next conserva la pantalla oculta al salir: que no quede la contraseña escrita ni un botón trabado.
  useEffect(
    () => () => {
      verifying.current = false;
      setPassword("");
      setCode("");
      setStep("form");
      setBusy(false);
      setError(null);
      setNotice(null);
    },
    [],
  );

  if (!supabaseConfigured) {
    return (
      <AuthFrame>
        <h1 className="text-2xl font-semibold">Falta conectar Supabase</h1>
        <p className="mt-3 text-muted-foreground">
          Agregá <code className="text-foreground">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
          <code className="text-foreground">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> en <code className="text-foreground">apps/web/.env.local</code> y
          reiniciá el servidor.
        </p>
      </AuthFrame>
    );
  }

  function go(to: Mode) {
    setMode(to);
    setStep("form");
    setPassword("");
    setCode("");
    setError(null);
    setNotice(null);
  }

  /** Corre el paso actual. Sirve también para pedir otro código. */
  async function send() {
    const mail = normalizeEmail(email);
    if (!mail) return setError("Revisá el correo.");
    const inv = invited ?? normalizeInvite(invite);
    if (mode === "crear") {
      if (!inv) return setError("Necesitás un código de invitación.");
      const problem = passwordProblem(password);
      if (problem) return setError(problem);
    }
    const back = `${location.origin}${target}`;
    setBusy(true);
    try {
      if (mode === "entrar") {
        if ((await supabaseAuth.signIn(mail, password, back)) === "ok") return router.replace(next);
      } else if (mode === "crear") {
        const result = await supabaseAuth.signUp(mail, password, inv, back);
        if (result === "ok") return router.replace(next);
        if (result === "exists") {
          go("entrar");
          setNotice("Ese correo ya tiene cuenta. Entrá con tu contraseña.");
          return;
        }
      } else {
        // Al entrar con código, la invitación crea la cuenta si hace falta. Recuperar nunca crea una.
        await supabaseAuth.requestCode(mail, mode === "codigo" && inv ? inv : null, back);
      }
      setStep("code");
      setNotice(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    verifying.current = true;
    try {
      await supabaseAuth.verifyCode(normalizeEmail(email) ?? email, code, mode === "crear" || mode === "entrar" ? password : undefined);
      router.replace(target);
    } catch (err) {
      if (err instanceof PasswordNotSaved) return router.replace(passwordPath(next));
      verifying.current = false;
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (step === "code") {
    return (
      <AuthFrame>
        <h1 className="text-[32px] leading-tight font-semibold">Revisá tu correo</h1>
        <p className="mt-2 text-[15px] break-words text-muted-foreground">Te mandamos un código de 6 números a {email}. Si no lo ves, buscalo en spam.</p>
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
          <FormError>{error}</FormError>
          {notice ? <p role="status" className="text-[15px]">{notice}</p> : null}
          <button type="submit" disabled={busy || code.length < 6} className={`${pillButton} justify-center`}>
            {busy ? "Un momento…" : mode === "olvide" ? "Seguir" : "Entrar"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setError(null);
              setNotice(null);
              setCode("");
              await send();
            }}
            className={textButton}
          >
            Mandarme otro código
          </button>
          <button type="button" onClick={() => go(mode)} className={textButton}>
            Usar otro correo
          </button>
        </form>
      </AuthFrame>
    );
  }

  const c = copy[mode];
  return (
    <AuthFrame>
      <h1 className="text-[32px] leading-tight font-semibold">{mode === "crear" && invited ? "Te invitaron a Aret" : c.title}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">{mode === "crear" && invited ? `Para planear paseos con tu gente. ${c.text}` : c.text}</p>
      <form
        key={mode}
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          void send();
        }}
        className="mt-6 flex flex-col gap-4"
      >
        {notice ? <p role="status" className="rounded-2xl bg-secondary px-4 py-3 text-[15px]">{notice}</p> : null}
        {mode === "crear" && !invited ? (
          <label className="flex flex-col gap-2 text-sm font-medium">
            Código de invitación
            <input required value={invite} onChange={(e) => setInvite(e.target.value)} autoComplete="off" className={`${field} font-mono tracking-widest uppercase`} placeholder="A1B2C3D4" />
          </label>
        ) : null}
        <label className="flex flex-col gap-2 text-sm font-medium">
          Correo
          <input type="email" name="email" required autoComplete={mode === "crear" ? "email" : "username"} value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="tu@correo.com" />
        </label>
        {mode === "entrar" || mode === "crear" ? <PasswordField isNew={mode === "crear"} label={mode === "crear" ? "Elegí una contraseña" : "Contraseña"} value={password} onChange={setPassword} /> : null}
        <FormError>{error}</FormError>
        <button type="submit" disabled={busy} className={`${pillButton} justify-center`}>
          {busy ? c.busy : c.submit}
        </button>
      </form>
      <div className="mt-4 flex flex-col items-center gap-1 border-t border-border pt-4">
        {mode === "entrar" ? (
          <>
            <button type="button" onClick={() => go("olvide")} className={textButton}>Olvidé mi contraseña</button>
            <button type="button" onClick={() => go("codigo")} className={textButton}>Entrar con un código al correo</button>
            <button type="button" onClick={() => go("crear")} className={textButton}>Tengo una invitación</button>
          </>
        ) : (
          <button type="button" onClick={() => go("entrar")} className={textButton}>
            {mode === "crear" ? "Ya tengo cuenta" : "Entrar con contraseña"}
          </button>
        )}
      </div>
    </AuthFrame>
  );
}
