"use client";

import { useSyncExternalStore } from "react";
import type { Workout } from "./sample";

// Entrenos registrados por el usuario. Por ahora viven en el navegador; Supabase los reemplaza después.
const KEY = "aret:workouts";
const listeners = new Set<() => void>();
const EMPTY: Workout[] = [];
let cache: { raw: string | null; value: Workout[] } = { raw: null, value: EMPTY };

function read(): Workout[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let value: Workout[] = EMPTY;
    try {
      value = raw ? (JSON.parse(raw) as Workout[]) : EMPTY;
    } catch {
      value = EMPTY;
    }
    cache = { raw, value };
  }
  return cache.value;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWorkouts() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function addWorkout(w: Workout) {
  const next = [...read(), { ...w, id: crypto.randomUUID() }];
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function clearWorkouts() {
  localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}
