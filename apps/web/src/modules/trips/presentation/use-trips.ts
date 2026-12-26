"use client";

import { useCallback, useEffect, useState } from "react";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import type { Trip } from "../domain/trip";
import { supabaseTripRepository as repo } from "../infrastructure/supabase-trip-repository";

/** Los paseos de mis grupos. `trips` y `groups` son null mientras cargan. */
export function useTrips() {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setTrips(await repo.mine());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    reload();
    supabaseGroupRepository.mine().then(setGroups, () => setGroups([]));
  }, [reload]);

  return { trips, groups, error, reload };
}
