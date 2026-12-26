"use client";

import { useEffect, useState } from "react";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";

// Varias tarjetas del mismo grupo comparten la consulta mientras está en curso.
const inFlight = new Map<string, Promise<string[]>>();

function fetchMembers(groupId: string): Promise<string[]> {
  const current = inFlight.get(groupId);
  if (current) return current;
  const request = supabaseGroupRepository
    .members(groupId)
    .then((ms) => ms.map((m) => m.userId))
    .finally(() => inFlight.delete(groupId));
  inFlight.set(groupId, request);
  return request;
}

/** Integrantes del grupo del plan. Vacío sin grupo, mientras carga o si falla: solo se deja de mostrar quién falta. */
export function useMembers(groupId: string | null): string[] {
  const [found, setFound] = useState<{ groupId: string; ids: string[] } | null>(null);

  useEffect(() => {
    if (!groupId) return;
    let alive = true;
    fetchMembers(groupId).then(
      (ids) => alive && setFound({ groupId, ids }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [groupId]);

  return found && found.groupId === groupId ? found.ids : [];
}
