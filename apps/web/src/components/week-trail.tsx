import type { Day } from "@/lib/sample";

const W = 600;
const H = 180;
const PAD_X = 24;
const PAD_TOP = 28;
const PAD_BOTTOM = 16;

// Esfuerzo del día: commits + minutos de movimiento (10 min ≈ 1 commit).
export function effort(day: Day) {
  const minutes = day.workouts.reduce((sum, w) => sum + w.minutes, 0);
  return day.commits + minutes / 10;
}

export function smoothPath(points: [number, number][]) {
  if (points.length < 2) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const t = 0.18;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const weekday = new Intl.DateTimeFormat("es-CR", { weekday: "short", timeZone: "UTC" });

export function WeekTrail({ days }: { days: Day[] }) {
  const scores = days.map(effort);
  const max = Math.max(...scores, 1);
  const step = (W - PAD_X * 2) / (days.length - 1);
  const points = scores.map(
    (s, i) => [PAD_X + i * step, PAD_TOP + (1 - s / max) * (H - PAD_TOP - PAD_BOTTOM)] as [number, number],
  );
  const line = smoothPath(points);
  const area = `${line} L ${points.at(-1)![0]} ${H} L ${points[0][0]} ${H} Z`;
  const last = points.at(-1)!;

  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`Esfuerzo de los últimos ${days.length} días: ${scores.map((s) => Math.round(s)).join(", ")}`}
      >
        <defs>
          <linearGradient id="trail-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0" />
            <stop offset="0.35" stopColor="var(--brand)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--brand)" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="trail-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--brand)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
          <filter id="trail-glow" x="-10%" y="-50%" width="120%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>

        {points.map(([x], i) => (
          <line key={i} x1={x} x2={x} y1={PAD_TOP - 12} y2={H} stroke="var(--border)" strokeWidth="1" strokeDasharray="2 5" />
        ))}

        <path d={area} fill="url(#trail-area)" className="trail-late" />
        <path
          d={line}
          fill="none"
          stroke="url(#trail-stroke)"
          strokeWidth="10"
          strokeLinecap="round"
          filter="url(#trail-glow)"
          pathLength={1}
          className="trail-line"
          style={{ ["--trail-length" as string]: 1 }}
        />
        <path
          d={line}
          fill="none"
          stroke="url(#trail-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength={1}
          className="trail-line"
          style={{ ["--trail-length" as string]: 1 }}
        />

        {points.map(([x, y], i) =>
          days[i].workouts.length > 0 ? (
            <circle key={i} cx={x} cy={y} r="4" fill="#000" stroke="var(--brand)" strokeWidth="2" className="trail-late" />
          ) : null,
        )}

        <g className="trail-late">
          <circle cx={last[0]} cy={last[1]} r="14" fill="var(--brand)" opacity="0.18" />
          <circle cx={last[0]} cy={last[1]} r="5" fill="var(--brand)" />
        </g>
      </svg>

      <ol className="mt-3 grid grid-cols-7 text-center text-[13px]">
        {days.map((d, i) => {
          const isToday = i === days.length - 1;
          return (
            <li key={d.date} className="flex flex-col items-center gap-1">
              <span className={isToday ? "font-semibold text-foreground" : "text-muted-foreground"}>
                {isToday ? "Hoy" : weekday.format(new Date(d.date)).replace(".", "")}
              </span>
              <span className="tabular-nums text-foreground">{d.commits}</span>
              <span
                aria-label={d.workouts.length ? "Entrenó" : "Sin entreno"}
                className={
                  d.workouts.length
                    ? "size-1.5 rounded-full bg-brand shadow-[0_0_8px_var(--brand)]"
                    : "size-1.5 rounded-full bg-border"
                }
              />
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
