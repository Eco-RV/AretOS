"use client";

import { useState } from "react";
import { useSession } from "@/modules/auth/presentation/session";
import { card, field, pillButton } from "@/shared/presentation/app-shell";
import { toDraft, validateProfile } from "../domain/profile";
import { profileRepository } from "../infrastructure/supabase-profile-repository";
import { AccentPicker, PersonBar } from "./identity-fields";
import { forgetProfile } from "./use-profiles";

/** Lo primero al entrar: nombre y color, que es como los demás te reconocen. Se va al guardar. */
export function WelcomeCard() {
  const { userId, profile, refreshProfile } = useSession();
  const [name, setName] = useState("");
  const [accent, setAccent] = useState(profile.accent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = validateProfile({ ...toDraft(profile), displayName: name, accent });
    if (!v.ok) return setError(v.error);
    setBusy(true);
    try {
      await profileRepository.update(userId, v.value);
      forgetProfile(userId);
      await refreshProfile();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="bienvenida" className={`${card} mb-8 p-5 lg:p-8`}>
      <h2 id="bienvenida" className="text-[26px] font-semibold">
        ¿Cómo te dicen?
      </h2>
      <p className="mt-1 text-muted-foreground">Con tu nombre y tu color te reconocen los demás en cada paseo.</p>
      <form onSubmit={save} className="mt-5 grid items-end gap-5 lg:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Tu nombre
          <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" className={field} maxLength={60} />
        </label>
        <PersonBar profile={{ ...profile, displayName: name.trim(), accent }} />
        <AccentPicker value={accent} onChange={setAccent} />
        <button disabled={busy} className={pillButton}>
          {busy ? "Guardando…" : "Listo"}
        </button>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      </form>
    </section>
  );
}
