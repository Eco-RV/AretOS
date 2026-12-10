"use client";

import { useEffect, useState } from "react";
import type { Profile } from "../domain/profile";
import { profileRepository } from "../infrastructure/supabase-profile-repository";

// Caché simple en memoria para no pedir el mismo perfil en cada vista.
const cache = new Map<string, Profile>();

export function useProfiles(ids: string[]): Map<string, Profile> {
  const key = [...new Set(ids)].sort().join(",");
  const [, setVersion] = useState(0);

  useEffect(() => {
    const missing = key ? key.split(",").filter((id) => !cache.has(id)) : [];
    if (missing.length === 0) return;
    let alive = true;
    profileRepository.byIds(missing).then((found) => {
      found.forEach((p, id) => cache.set(id, p));
      if (alive) setVersion((v) => v + 1);
    });
    return () => {
      alive = false;
    };
  }, [key]);

  return new Map(key ? key.split(",").flatMap((id) => (cache.has(id) ? [[id, cache.get(id)!] as const] : [])) : []);
}

export function forgetProfile(id: string) {
  cache.delete(id);
}
