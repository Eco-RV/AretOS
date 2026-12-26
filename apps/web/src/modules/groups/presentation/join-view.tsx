"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { safeNext } from "@/modules/auth/application/auth";
import { useSession } from "@/modules/auth/presentation/session";
import { WelcomeCard } from "@/modules/profile/presentation/welcome-card";
import { card, pillButton } from "@/shared/presentation/app-shell";
import { supabaseGroupRepository as repo } from "../infrastructure/supabase-group-repository";

/** Destino del enlace de invitación, ya con sesión: suma al grupo, pide el nombre si falta y sigue al paseo. */
export function JoinView() {
  const { code } = useParams<{ code: string }>();
  const { profile } = useSession();
  const router = useRouter();
  const target = useSearchParams().get("ir");
  const next = target ? safeNext(target) : "/grupos";
  const [state, setState] = useState<"joining" | "joined" | { error: string }>("joining");
  const named = profile.displayName !== "";

  useEffect(() => {
    let alive = true;
    repo.accept(code).then(
      () => alive && setState("joined"),
      (e) => alive && setState({ error: (e as Error).message }),
    );
    return () => {
      alive = false;
    };
  }, [code]);

  useEffect(() => {
    if (state === "joined" && named) router.replace(next);
  }, [state, named, next, router]);

  if (typeof state === "object") {
    return (
      <div className={`${card} px-6 py-12 text-center`}>
        <p className="text-lg font-semibold">{state.error}</p>
        <p className="mx-auto mt-2 mb-5 max-w-sm text-muted-foreground">Pedile un enlace nuevo a quien te invitó.</p>
        <Link href="/" className={pillButton}>
          Ir a Inicio
        </Link>
      </div>
    );
  }
  if (state === "joined" && !named) return <WelcomeCard />;
  return <div className={`${card} h-60 animate-pulse`} aria-busy="true" aria-label="Entrando al grupo" />;
}
