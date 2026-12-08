"use client";

import { useSyncExternalStore } from "react";

// Pequeño almacén reactivo sobre localStorage, compartido entre pestañas.
export function createLocalStore<T>(key: string, fallback: T) {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } = { raw: null, value: fallback };

  function get(): T {
    const raw = localStorage.getItem(key);
    if (raw !== cache.raw) {
      let value = fallback;
      try {
        value = raw ? (JSON.parse(raw) as T) : fallback;
      } catch {
        value = fallback;
      }
      cache = { raw, value };
    }
    return cache.value;
  }

  function set(value: T | null) {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
  }

  function subscribe(cb: () => void) {
    listeners.add(cb);
    const onStorage = (e: StorageEvent) => e.key === key && cb();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(cb);
      window.removeEventListener("storage", onStorage);
    };
  }

  function use() {
    return useSyncExternalStore(subscribe, get, () => fallback);
  }

  return { get, set, use };
}
