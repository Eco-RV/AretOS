"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { pillButton } from "@/shared/presentation/app-shell";
import { supabase, supabaseConfigured } from "@/shared/infrastructure/supabase/client";
import { passwordProblem, safeNext } from "../application/auth";
import { supabaseAuth } from "../infrastructure/supabase-auth";
import { AuthFrame, FormError, PasswordField, textButton } from "./auth-fields";

/** Poner o cambiar la contraseña con la sesión abierta. Sin sesión, manda a pedir un código. */
export function PasswordView() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("siguiente"));
  const recover = `/entrar?modo=olvide&siguiente=${encodeURIComponent(next)}`;
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return router.replace("/entrar");
    supabase()
      .auth.getSession()
      .then(({ data }) => (data.session ? setEmail(data.session.user.email ?? "") : router.replace(recover)));
  }, [router, recover]);

  // Next conserva la pantalla oculta al salir: que no quede la contraseña escrita.
  useEffect(
    () => () => {
      setEmail(null);
      setPassword("");
      setError(null);
      setBusy(false);
    },
    [],
  );

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      if ((await supabaseAuth.setPassword(password)) === "verify") {
        await supabaseAuth.signOut();
        router.replace(recover);
      } else router.replace(next);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (email === null) return <AuthFrame><p role="status" className="text-muted-foreground">Cargando…</p></AuthFrame>;
  return (
    <AuthFrame>
      <h1 className="text-[32px] leading-tight font-semibold">Elegí tu contraseña</h1>
      <p className="mt-2 text-[15px] break-words text-muted-foreground">Es para entrar con {email}.</p>
      <form onSubmit={save} className="mt-6 flex flex-col gap-4">
        <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField isNew label="Contraseña nueva" value={password} onChange={setPassword} />
        <FormError>{error}</FormError>
        <button type="submit" disabled={busy} className={`${pillButton} justify-center`}>
          {busy ? "Guardando…" : "Guardar contraseña"}
        </button>
        <button type="button" onClick={() => router.replace(next)} className={textButton}>
          Ahora no
        </button>
      </form>
    </AuthFrame>
  );
}
