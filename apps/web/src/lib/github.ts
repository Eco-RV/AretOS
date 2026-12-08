"use client";

import { useEffect, useState } from "react";
import { config } from "./config";
import { createLocalStore } from "./local-store";

export type GithubActivity = {
  login: string;
  source: "graphql" | "public";
  streak: number;
  best_streak: number;
  last_7_days: { date: string; count: number }[];
  total_year: number;
};

const loginStore = createLocalStore<string | null>("aret:github", null);
export const useGithubLogin = loginStore.use;
export const setGithubLogin = (login: string | null) => loginStore.set(login);

export async function fetchActivity(login: string): Promise<GithubActivity> {
  const res = await fetch(`${config.apiUrl}/github/${encodeURIComponent(login)}`).catch(() => {
    throw new Error("No se pudo conectar con el verificador de Aret. Puede estar despertando: probá de nuevo en unos segundos.");
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "No se pudo leer GitHub.");
  return body as GithubActivity;
}

type State = { status: "idle" | "loading" | "ready" | "error"; data?: GithubActivity; error?: string };

export function useGithubActivity(login: string | null) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!login) return;
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- marca de carga al cambiar de usuario
    setState((s) => ({ status: "loading", data: s.data?.login === login ? s.data : undefined }));
    fetchActivity(login)
      .then((data) => alive && setState({ status: "ready", data }))
      .catch((e: Error) => alive && setState({ status: "error", error: e.message }));
    return () => {
      alive = false;
    };
  }, [login, attempt]);
  const retry = () => setAttempt((n) => n + 1);
  return login ? { ...state, retry } : { status: "idle" as const, retry };
}
