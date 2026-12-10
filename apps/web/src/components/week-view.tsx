"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bike, Check, Dumbbell, Footprints, GitCommitHorizontal, Loader2, Trophy } from "lucide-react";
import { Shell } from "@/components/shell";
import { Input } from "@/components/ui/input";
import { WeekTrail } from "@/components/week-trail";
import { WorkoutDialog } from "@/components/workout-dialog";
import { setGithubLogin, useGithubActivity, useGithubLogin } from "@/lib/github";
import { goals, isoDate, sampleWeek, workoutKinds, type Day, type Workout } from "@/lib/sample";
import { formatAmount, shortAddress, tokenSymbol, useChallenges, type OnchainChallenge } from "@/lib/stellar";
import { useWorkouts } from "@/lib/workouts";

const dayName = new Intl.DateTimeFormat("es-CR", { weekday: "long" });

function parseDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
}

function Meter({ value, max, tone }: { value: number; max: number; tone: "code" | "move" }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-border" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out ${tone === "code" ? "bg-foreground" : "bg-brand shadow-[0_0_10px_var(--brand)]"}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function ChallengeRow({ c, now }: { c: OnchainChallenge; now: number }) {
  const days = Math.ceil((Number(c.deadline) - now / 1000) / 86_400);
  return (
    <Link href={`/labs/retos#reto-${c.id}`} className="block px-4 py-3 transition-colors hover:bg-white/[0.03] focus-visible:bg-white/[0.03] focus-visible:outline-none">
      <p className="text-[13px] text-muted-foreground">Patrocina {shortAddress(c.sponsor)}</p>
      <p className="mt-0.5 text-[15px] leading-snug font-semibold">{c.title}</p>
      <p className="mt-1 text-[13px] text-muted-foreground">
        <span className="font-semibold text-brand">
          {formatAmount(c.prize)} {tokenSymbol(c.token)}
        </span>{" "}
        por persona, {c.max_winners - c.winners} cupos libres, cierra en {days} {days === 1 ? "día" : "días"}
      </p>
    </Link>
  );
}

function workoutText(w: Workout) {
  const k = workoutKinds.find((x) => x.kind === w.kind);
  return `${k?.done ?? "Entreno"}${w.detail ? `: ${w.detail}` : ""}, ${w.minutes} min`;
}

const workoutIcon = (w: Workout) => (w.kind === "gimnasio" ? Dumbbell : w.kind === "bici" ? Bike : Footprints);

function ConnectGithub() {
  const [login, setLogin] = useState("");
  const valid = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(login.trim());
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) setGithubLogin(login.trim());
      }}
    >
      <h2 className="text-[28px] leading-tight font-semibold tracking-tight [font-stretch:105%]">Conectá tu GitHub para ver tu semana.</h2>
      <p className="text-[15px] text-muted-foreground">
        Leemos tu calendario de contribuciones para calcular la racha. Tus entrenos los registrás acá.
      </p>
      <div className="flex gap-2">
        <label htmlFor="gh" className="sr-only">
          Usuario de GitHub
        </label>
        <div className="relative flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">@</span>
          <Input id="gh" autoComplete="username" placeholder="tu-usuario" value={login} onChange={(e) => setLogin(e.target.value)} className="h-11 pl-7" />
        </div>
        <button
          type="submit"
          disabled={!valid}
          className="h-11 rounded-full bg-foreground px-5 text-[15px] font-semibold text-background shadow-[0_0_24px_-6px_var(--brand)] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
        >
          Conectar GitHub
        </button>
      </div>
    </form>
  );
}

export function WeekView() {
  const [today] = useState(() => isoDate(new Date()));
  const logged = useWorkouts();
  const login = useGithubLogin();
  const gh = useGithubActivity(login);
  const chain = useChallenges();
  const [celebrate, setCelebrate] = useState(false);
  const [now] = useState(() => Date.now());

  const week: Day[] = useMemo(() => {
    const counts = new Map(gh.data?.last_7_days.map((d) => [d.date, d.count]) ?? []);
    return sampleWeek(today, login).map((d) => ({
      ...d,
      commits: counts.get(d.date) ?? 0,
      workouts: [...d.workouts, ...logged.filter((w) => w.date === d.date)],
    }));
  }, [today, logged, gh.data, login]);

  const todayDay = week.at(-1)!;
  const commitDays = week.filter((d) => d.commits > 0).length;
  const workouts = week.flatMap((d) => d.workouts);
  const commits = week.reduce((s, d) => s + d.commits, 0);
  const minutes = workouts.reduce((s, w) => s + w.minutes, 0);
  const todayMinutes = todayDay.workouts.reduce((s, w) => s + w.minutes, 0);

  const mission = [
    { label: "Un commit", done: todayDay.commits > 0 },
    { label: `${goals.missionMinutes} minutos de movimiento`, done: todayMinutes >= goals.missionMinutes },
  ];
  const missionDone = mission.filter((p) => p.done).length;
  const complete = missionDone === mission.length;

  const activity = [...week]
    .reverse()
    .flatMap((d) => [
      ...[...d.workouts].reverse().map((w, i) => ({
        key: w.id ?? `${d.date}-${w.kind}-${i}`,
        date: d.date,
        icon: workoutIcon(w),
        move: true,
        text: workoutText(w),
      })),
      ...(d.commits
        ? [{ key: `${d.date}-c`, date: d.date, icon: GitCommitHorizontal, move: false, text: `${d.commits} ${d.commits === 1 ? "contribución" : "contribuciones"} en GitHub` }]
        : []),
    ])
    .slice(0, 6);

  const openChallenges = chain.items.filter((c) => c.winners < c.max_winners && !c.refunded && Number(c.deadline) * 1000 > now).slice(0, 3);
  const challengeList = chain.loading ? (
    <p className="px-4 py-3 text-[13px] text-muted-foreground">Leyendo el contrato…</p>
  ) : openChallenges.length ? (
    openChallenges.map((c) => <ChallengeRow key={c.id} c={c} now={now} />)
  ) : (
    <p className="px-4 py-3 text-[13px] text-muted-foreground">No hay retos abiertos ahora.</p>
  );

  const streak = gh.data?.streak ?? 0;

  return (
    <Shell
      active="/labs"
      title="Mi semana"
      aside={
        <div className="flex flex-col gap-4">
          <section className="overflow-hidden rounded-2xl border border-border">
            <h2 className="px-4 pt-3 pb-1 text-xl font-semibold tracking-tight">Retos abiertos</h2>
            <div className="divide-y divide-border">{challengeList}</div>
            <Link href="/labs/retos" className="block px-4 py-3 text-[15px] text-brand hover:bg-white/[0.03]">
              Ver todos los retos
            </Link>
          </section>
          <p className="px-4 text-[13px] leading-relaxed text-muted-foreground">
            Los premios están depositados en un contrato en Stellar y se pagan solos cuando cumplís la meta.
          </p>
        </div>
      }
    >
      <WorkoutDialog
        onSaved={(m) => {
          if (todayMinutes < goals.missionMinutes && todayMinutes + m >= goals.missionMinutes) setCelebrate(true);
        }}
      />

      {/* Racha y estela */}
      <section className="border-b border-border px-4 pt-5 pb-6">
        {!login ? (
          <ConnectGithub />
        ) : (
          <>
            <p className="flex items-center gap-2 text-[15px] text-muted-foreground">
              @{login}
              <button className="text-[13px] underline-offset-4 hover:text-foreground hover:underline" onClick={() => setGithubLogin(null)}>
                Cambiar
              </button>
            </p>
            {gh.status === "error" ? (
              <p className="mt-2 text-[15px] text-destructive">
                {gh.error}{" "}
                <button className="text-foreground underline underline-offset-4" onClick={gh.retry}>
                  Reintentar
                </button>
              </p>
            ) : !gh.data ? (
              <p className="mt-2 flex items-center gap-2 text-[17px] text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Leyendo tu GitHub…
              </p>
            ) : (
              <>
                <h2 className="mt-1 text-[28px] leading-tight font-semibold tracking-tight [font-stretch:105%]">
                  {streak === 0
                    ? "Hoy arranca tu racha."
                    : `Llevás ${streak} ${streak === 1 ? "día seguido" : "días seguidos"} con commits.`}
                </h2>
                <p className="mt-1 text-[15px] text-muted-foreground">
                  Esta semana: {commits} contribuciones y {minutes} minutos de movimiento. Tu mejor racha del año fue de {gh.data.best_streak}{" "}
                  {gh.data.best_streak === 1 ? "día" : "días"}.
                </p>
              </>
            )}
          </>
        )}
        <div className="mt-6">
          <WeekTrail key={gh.data?.login ?? "sin-github"} days={week} />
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
        <div className={`relative overflow-hidden rounded-2xl border p-4 transition-colors duration-700 ${complete ? "border-brand/60" : "border-border"}`}>
          <div
            aria-hidden
            className={`pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-brand blur-3xl transition-opacity duration-700 ${complete ? "opacity-40" : "opacity-20"}`}
          />
          <div className="relative flex items-baseline justify-between">
            <h3 className="text-[17px] font-semibold" aria-live="polite">
              {complete ? "Misión cumplida" : "Misión de hoy"}
            </h3>
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {missionDone} de {mission.length}
            </span>
          </div>
          <ul className="relative mt-3 flex flex-col gap-2.5">
            {mission.map((p) => (
              <li key={p.label} className="flex items-center gap-3 text-[15px]">
                <span
                  className={
                    p.done
                      ? `grid size-6 place-items-center rounded-full bg-brand text-black ${celebrate ? "animate-in zoom-in-50 duration-500" : ""}`
                      : "grid size-6 place-items-center rounded-full border border-muted-foreground/60"
                  }
                >
                  {p.done ? <Check className="size-4" strokeWidth={3} /> : null}
                </span>
                <span className={p.done ? "text-muted-foreground line-through decoration-muted-foreground/50" : ""}>{p.label}</span>
              </li>
            ))}
          </ul>
          {complete ? (
            <p className="relative mt-4 text-[15px] text-muted-foreground">Hoy moviste {todayMinutes} minutos. Mañana sigue la racha.</p>
          ) : (
            <Link
              href="/labs?entreno=nuevo"
              scroll={false}
              className="relative mt-4 inline-flex h-9 items-center rounded-full bg-foreground px-4 text-[15px] font-semibold text-background focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
              Registrar entreno
            </Link>
          )}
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
                <p className="text-[15px] text-muted-foreground">{a.date === today ? "Hoy" : dayName.format(parseDate(a.date))}</p>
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
        <div className="divide-y divide-border">{challengeList}</div>
      </section>
    </Shell>
  );
}
