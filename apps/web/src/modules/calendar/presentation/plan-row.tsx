import Link from "next/link";
import { useProfiles } from "@/modules/profile/presentation/use-profiles";
import { toLocalDate } from "@/shared/domain/local-date";
import { focusRing } from "@/shared/presentation/app-shell";
import type { CalendarEvent } from "../domain/event";
import { goingTo, monthLabel, weekdayLabel } from "../domain/plan";

/** Un plan en una fila: fecha, título y una barra por cada persona que va. */
export function PlanRow({ event, timeZone }: { event: CalendarEvent; timeZone: string }) {
  const going = goingTo(event);
  const shown = going.slice(0, 5);
  const profiles = useProfiles(shown);
  const date = toLocalDate(event.startsAt, timeZone);
  return (
    <Link href={`/planes/${event.id}`} className={`flex items-center gap-3.5 rounded-2xl px-4 py-3.5 hover:bg-accent ${focusRing}`}>
      <span className="w-9 shrink-0 font-heading leading-tight tabular-nums">
        <span className="block text-[26px] leading-none font-semibold">{Number(date.slice(8))}</span>
        <span className="text-[14px] text-muted-foreground">{monthLabel(date)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{event.title}</span>
        <span className="block text-[14px] text-muted-foreground">
          {weekdayLabel(date)}, {going.length === 0 ? "todavía no va nadie" : going.length === 1 ? "va 1" : `van ${going.length}`}
        </span>
      </span>
      <span aria-hidden className="flex w-14 shrink-0 flex-col gap-[3px]">
        {shown.map((id) => (
          <span key={id} className="h-[7px] rounded-full bg-secondary" style={{ background: profiles.get(id)?.accent }} />
        ))}
      </span>
    </Link>
  );
}
