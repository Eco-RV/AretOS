"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Profile } from "@/modules/profile/domain/profile";
import { profileRepository } from "@/modules/profile/infrastructure/supabase-profile-repository";
import { supabase, supabaseConfigured } from "@/shared/infrastructure/supabase/client";
import { signInPath } from "../application/auth";

type Session = {
  userId: string;
  email: string;
  profile: Profile;
  refreshProfile: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession fuera de <SessionGate>");
  return s;
}

/** Aplica el acento del perfil a toda la app. */
export function useAccent(accent: string | undefined) {
  useEffect(() => {
    if (!accent) return;
    const root = document.documentElement;
    const prev = root.style.getPropertyValue("--brand");
    root.style.setProperty("--brand", accent);
    return () => {
      if (prev) root.style.setProperty("--brand", prev);
      else root.style.removeProperty("--brand");
    };
  }, [accent]);
}

type State =
  | { status: "loading" }
  | { status: "anon" }
  | { status: "ready"; userId: string; email: string; profile: Profile }
  | { status: "error"; message: string };

/** Protege las rutas de la app: sin sesión manda a /entrar. */
export function SessionGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>(supabaseConfigured ? { status: "loading" } : { status: "anon" });

  const load = useCallback(async (userId: string | undefined, email: string | undefined) => {
    if (!userId) {
      setState({ status: "anon" });
      return;
    }
    try {
      const profile = await profileRepository.byId(userId);
      if (!profile) throw new Error("Tu perfil no existe todavía. Recargá en un momento.");
      setState({ status: "ready", userId, email: email ?? "", profile });
    } catch (e) {
      setState({ status: "error", message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const client = supabase();
    client.auth.getSession().then(({ data }) => load(data.session?.user.id, data.session?.user.email));
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        load(session?.user.id, session?.user.email);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  useEffect(() => {
    if (state.status !== "anon") return;
    // Sin Supabase configurado (p. ej. el deploy del demo) se muestra Labs en vez de la pantalla de configuración.
    if (!supabaseConfigured) router.replace("/labs");
    else router.replace(signInPath(pathname, window.location.search));
  }, [state.status, router, pathname]);

  const ready = state.status === "ready" ? state : null;
  useAccent(ready?.profile.accent);

  const refreshProfile = useCallback(async () => {
    if (state.status === "ready") await load(state.userId, state.email);
  }, [state, load]);

  if (state.status === "error") {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-lg font-semibold">Algo salió mal</p>
        <p className="mt-2 text-muted-foreground">{state.message}</p>
        <button onClick={() => location.reload()} className="mt-6 rounded-full bg-foreground px-5 py-2 font-semibold text-background">
          Reintentar
        </button>
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true" aria-label="Cargando">
        <div className="size-8 animate-spin rounded-full border-2 border-border border-t-brand" />
      </div>
    );
  }

  return (
    <SessionContext.Provider value={{ userId: ready.userId, email: ready.email, profile: ready.profile, refreshProfile }}>
      {children}
    </SessionContext.Provider>
  );
}
