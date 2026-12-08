import Link from "next/link";
import { Check, Dumbbell, Footprints, GitCommitHorizontal, Trophy } from "lucide-react";
import { Shell } from "@/components/shell";
import { WeekTrail } from "@/components/week-trail";
import { challenges, goals, mission, profile, repos, week, type Challenge } from "@/lib/sample";

const dayName = new Intl.DateTimeFormat("es-CR", { weekday: "long", timeZone: "UTC" });

function daysLeft(deadline: string, today = "2026-12-08") {
  return Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000);
}

function Meter({ value, max, tone }: { value: number; max: number; tone: "code" | "move" }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-border" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div
        className={tone === "code" ? "h-full rounded-full bg-foreground" : "h-full rounded-full bg-brand shadow-[0_0_10px_var(--brand)]"}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function ChallengeRow({ c }: { c: Challenge }) {
  const left = daysLeft(c.deadline);
  return (
    <Link href={`/retos#${c.id}`} className="block px-4 py-3 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.03] focus-visible:outline-none">
      <p className="text-[13px] text-muted-foreground">Patrocina {c.sponsor}</p>
      <p className="mt-0.5 text-[15px] leading-snug font-semibold">{c.title}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">
        <span className="font-semibold text-brand">
          {c.prize} {c.token}
        </span>{" "}
        por persona, {c.maxWinners - c.winners} cupos libres, cierra en {left} días
      </p>
    </Link>
  );
}

export default function MiSemana() {
  const today = week.at(-1)!;
  const commitDays = week.filter((d) => d.commits > 0).length;
  const workouts = week.flatMap((d) => d.workouts);
  const commits = week.reduce((s, d) => s + d.commits, 0);
  const minutes = workouts.reduce((s, w) => s + w.minutes, 0);
  const missionDone = mission.parts.filter((p) => p.done).length;

  const activity = [...week]
    .reverse()
    .flatMap((d) => [
      ...d.workouts.map((w) => ({
        key: `${d.date}-${w.kind}`,
        date: d.date,
        icon: w.kind === "gimnasio" ? Dumbbell : Footprints,
        move: true,
        text: `${w.kind === "correr" ? "Corriste" : w.kind === "gimnasio" ? "Gimnasio" : w.kind === "futbol" ? "Fútbol" : "Moviste el cuerpo"}${w.detail ? `: ${w.detail}` : ""}, ${w.minutes} min`,
      })),
      ...(d.commits
        ? [{ key: `${d.date}-c`, date: d.date, icon: GitCommitHorizontal, move: false, text: `${d.commits} commits en ${repos[d.commits % repos.length]}` }]
        : []),
    ])
    .slice(0, 6);

  return (
    <Shell
      active="/"
      title="Mi semana"
      aside={
        <div className="flex flex-col gap-4">
          <section className="overflow-hidden rounded-2xl border border-border">
            <h2 className="px-4 pt-3 pb-1 text-xl font-semibold tracking-tight">Retos abiertos</h2>
            <div className="divide-y divide-border">
              {challenges.map((c) => (
                <ChallengeRow key={c.id} c={c} />
              ))}
            </div>
            <Link href="/retos" className="block px-4 py-3 text-[15px] text-brand hover:bg-white/[0.03]">
              Ver todos los retos
            </Link>
          </section>
          <p className="px-4 text-[13px] leading-relaxed text-muted-foreground">
            Los premios están depositados en un contrato en Stellar y se pagan solos cuando cumplís la meta.
          </p>
        </div>
      }
    >
      {/* Racha y estela */}
      <section className="border-b border-border px-4 pt-5 pb-6">
        <p className="text-[15px] text-muted-foreground">@{profile.github}</p>
        <h2 className="mt-1 text-[28px] leading-tight font-semibold tracking-tight [font-stretch:105%]">
          Llevás {profile.streak} días seguidos con commits.
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Esta semana: {commits} commits y {minutes} minutos de movimiento. Tu mejor racha fue de {profile.bestStreak} días.
        </p>
        <div className="mt-6">
          <WeekTrail days={week} />
        </div>
      </section>

      {/* Balance */}
      <section className="grid grid-cols-2 gap-6 border-b border-border px-4 py-5" aria-label="Balance de la semana">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h3 className="text-[15px] font-semibold">Código</h3>
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {commitDays} de {goals.commitDays} días
            </span>
          </div>
          <Meter value={commitDays} max={goals.commitDays} tone="code" />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <h3 className="text-[15px] font-semibold">Movimiento</h3>
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {workouts.length} de {goals.workouts} entrenos
            </span>
          </div>
          <Meter value={workouts.length} max={goals.workouts} tone="move" />
        </div>
      </section>

      {/* Misión de hoy */}
      <section className="border-b border-border px-4 py-5">
        <div className="relative overflow-hidden rounded-2xl border border-border p-4">
          <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-brand/20 blur-3xl" />
          <div className="relative flex items-baseline justify-between">
            <h3 className="text-[17px] font-semibold">{mission.title}</h3>
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {missionDone} de {mission.parts.length}
            </span>
          </div>
          <ul className="relative mt-3 flex flex-col gap-2.5">
            {mission.parts.map((p) => (
              <li key={p.label} className="flex items-center gap-3 text-[15px]">
                <span
                  className={
                    p.done
                      ? "grid size-6 place-items-center rounded-full bg-brand text-black"
                      : "grid size-6 place-items-center rounded-full border border-muted-foreground/60"
                  }
                >
                  {p.done ? <Check className="size-4" strokeWidth={3} /> : null}
                </span>
                <span className={p.done ? "text-muted-foreground line-through decoration-muted-foreground/50" : ""}>{p.label}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/?entreno=nuevo"
            className="relative mt-4 inline-flex h-9 items-center rounded-full bg-foreground px-4 text-[15px] font-semibold text-background focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
          >
            Registrar entreno
          </Link>
        </div>
      </section>

      {/* Actividad */}
      <section aria-label="Actividad reciente">
        <h3 className="px-4 pt-4 pb-1 text-[17px] font-semibold">Actividad</h3>
        <ol className="divide-y divide-border">
          {activity.map((a) => (
            <li key={a.key} className="flex gap-3 px-4 py-3">
              <span
                className={
                  a.move
                    ? "grid size-10 shrink-0 place-items-center rounded-full bg-brand/15 text-brand"
                    : "grid size-10 shrink-0 place-items-center rounded-full bg-card text-foreground"
                }
              >
                <a.icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] text-muted-foreground">
                  {a.date === today.date ? "Hoy" : dayName.format(new Date(a.date))}
                </p>
                <p className="text-[15px]">{a.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Retos en móvil */}
      <section className="border-t border-border lg:hidden">
        <h3 className="flex items-center gap-2 px-4 pt-4 pb-1 text-[17px] font-semibold">
          <Trophy className="size-5 text-brand" /> Retos abiertos
        </h3>
        <div className="divide-y divide-border">
          {challenges.map((c) => (
            <ChallengeRow key={c.id} c={c} />
          ))}
        </div>
      </section>
    </Shell>
  );
}
