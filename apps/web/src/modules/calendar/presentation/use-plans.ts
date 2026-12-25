"use client";

import { useCallback, useEffect, useState } from "react";
import type { Group } from "@/modules/groups/domain/group";
import { supabaseGroupRepository } from "@/modules/groups/infrastructure/supabase-group-repository";
import { toLocalDate } from "@/shared/domain/local-date";
import { zonedInstant, type CalendarEvent } from "../domain/event";
import { upcomingPlans } from "../domain/plan";
import { supabaseEventRepository as repo } from "../infrastructure/supabase-event-repository";

/** Planes vigentes y mis grupos. `plans` es null mientras carga. */
export function usePlans(timeZone: string) {
  const [plans, setPlans] = useState<CalendarEvent[] | null>(null);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const now = new Date();
    try {
      const events = await repo.sharedSince(zonedInstant(toLocalDate(now, timeZone), "00:00", timeZone));
      setPlans(upcomingPlans(events, now, timeZone));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [timeZone]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga asíncrona desde Supabase
    reload();
    supabaseGroupRepository.mine().then(setGroups, () => setGroups([]));
  }, [reload]);

  return { plans, groups, error, reload };
}
