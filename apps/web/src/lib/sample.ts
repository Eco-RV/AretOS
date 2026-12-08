// Datos de ejemplo para "Mi semana". Las fechas son relativas a hoy para que el demo funcione cualquier día.
// GitHub y Supabase los reemplazan en los pasos siguientes.

export type WorkoutKind = "correr" | "gimnasio" | "bici" | "futbol" | "caminar";

export type Workout = {
  id?: string;
  kind: WorkoutKind;
  minutes: number;
  detail?: string;
  date?: string; // AAAA-MM-DD
};

export type Day = {
  date: string; // AAAA-MM-DD
  commits: number;
  workouts: Workout[];
};

export type Challenge = {
  id: number;
  title: string;
  sponsor: string;
  prize: number;
  token: "USDC" | "XLM";
  winners: number;
  maxWinners: number;
  deadline: string; // AAAA-MM-DD
  goal: { commitDays: number; workoutsPerWeek: number };
};

export const workoutKinds: { kind: WorkoutKind; label: string; done: string }[] = [
  { kind: "correr", label: "Correr", done: "Corriste" },
  { kind: "gimnasio", label: "Gimnasio", done: "Gimnasio" },
  { kind: "bici", label: "Bici", done: "Bici" },
  { kind: "futbol", label: "Fútbol", done: "Fútbol" },
  { kind: "caminar", label: "Caminar", done: "Caminaste" },
];

export function isoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + n));
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export const profile = {
  name: "Oswald Reid",
  github: "eco-rv",
  streak: 23,
  bestStreak: 41,
};

// Seis días anteriores más hoy. Hoy arranca sin entreno: el demo lo registra en vivo.
const pattern: Omit<Day, "date">[] = [
  { commits: 4, workouts: [] },
  { commits: 7, workouts: [] },
  { commits: 2, workouts: [{ kind: "gimnasio", minutes: 50, detail: "Pierna" }] },
  { commits: 5, workouts: [] },
  { commits: 9, workouts: [{ kind: "futbol", minutes: 60 }] },
  { commits: 3, workouts: [] },
  { commits: 6, workouts: [] },
];

// Los entrenos de ejemplo solo se muestran a la cuenta del demo; cualquier otra arranca sin entrenos.
export const demoLogin = (process.env.NEXT_PUBLIC_DEMO_LOGIN ?? "Eco-RV").toLowerCase();

export function sampleWeek(today: string, login?: string | null): Day[] {
  const withSamples = login?.toLowerCase() === demoLogin;
  return pattern.map((d, i) => ({
    ...d,
    workouts: withSamples ? d.workouts : [],
    date: addDays(today, i - (pattern.length - 1)),
  }));
}

export const goals = { commitDays: 7, workouts: 3, missionMinutes: 20 };

export function sampleChallenges(today: string): Challenge[] {
  return [
    {
      id: 0,
      title: "60 días de commits y 3 entrenos por semana",
      sponsor: "Nube Norte",
      prize: 100,
      token: "USDC",
      winners: 1,
      maxWinners: 2,
      deadline: addDays(today, 7),
      goal: { commitDays: 60, workoutsPerWeek: 3 },
    },
    {
      id: 1,
      title: "Primer mes sin romper la racha",
      sponsor: "Café Lab",
      prize: 25,
      token: "USDC",
      winners: 4,
      maxWinners: 10,
      deadline: addDays(today, 23),
      goal: { commitDays: 30, workoutsPerWeek: 2 },
    },
  ];
}

export const repos = ["aret-os", "elixir-os", "financeos"];
