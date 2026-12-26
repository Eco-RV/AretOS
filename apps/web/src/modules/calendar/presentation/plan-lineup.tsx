import type { Profile } from "@/modules/profile/domain/profile";
import { inkOn } from "@/shared/domain/color";
import { Avatar } from "@/shared/presentation/avatar";
import type { Lineup } from "../domain/plan";

const dashed = "flex h-[46px] w-[74%] items-center rounded-full border-2 border-dashed border-input px-4 text-[15px] text-muted-foreground";

/** Llegada: cada persona que va es una barra de su color que alcanza la fecha. Quien falta queda a medio camino. */
export function PlanLineup({
  lineup,
  profiles,
  nameOf,
  day,
  month,
  time,
}: {
  lineup: Lineup;
  profiles: Map<string, Profile>;
  nameOf: (id: string) => string;
  day: number | string;
  month: string;
  time: string;
}) {
  const { going, moreGoing, pending } = lineup;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-1.5 lg:grid-cols-[minmax(0,1fr)_160px]">
      <ul className="flex flex-col gap-1.5">
        {going.map((id, i) => {
          const p = profiles.get(id);
          return (
            <li
              key={id}
              className="bar-in flex h-[46px] w-full items-center gap-2.5 overflow-hidden rounded-full bg-secondary pr-4 pl-[7px] font-semibold"
              style={{ animationDelay: `${i * 50}ms`, ...(p ? { background: p.accent, color: inkOn(p.accent) } : {}) }}
            >
              <Avatar profile={p} size="sm" plain />
              <span className="truncate">{nameOf(id)}</span>
            </li>
          );
        })}
        {going.length === 0 ? <li className={`${dashed} w-full`}>Todavía no va nadie</li> : null}
        {moreGoing > 0 ? <li className="flex h-[46px] items-center px-4 text-[15px] font-medium">y {moreGoing} más</li> : null}
        {pending.map((id) => (
          <li key={id} className={dashed}>
            <span className="truncate">
              {nameOf(id)}
              <span className="sr-only">, sin responder</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex min-h-[150px] lg:min-h-[184px] flex-col items-center justify-center rounded-[30px] bg-primary px-1 text-center font-heading text-primary-foreground tabular-nums">
        <span className="text-[60px] leading-none font-semibold lg:text-[92px]">{day}</span>
        <span className="mt-1.5 text-[16px] leading-tight font-medium lg:text-[19px]">{month}</span>
        <span className="text-[16px] leading-tight font-medium lg:text-[19px]">{time}</span>
      </div>
    </div>
  );
}
