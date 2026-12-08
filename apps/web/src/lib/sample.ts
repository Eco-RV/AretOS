// Datos de ejemplo para la pantalla "Mi semana". Se reemplazan por GitHub y Supabase en los pasos siguientes.

export type Workout = {
  kind: "correr" | "gimnasio" | "bici" | "futbol" | "caminar";
  minutes: number;
  detail?: string;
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
  prize: number; // en la unidad del token
  token: "USDC" | "XLM";
  winners: number;
  maxWinners: number;
  deadline: string; // AAAA-MM-DD
  goal: { commitDays: number; workoutsPerWeek: number };
};

export const profile = {
  name: "Oswald Reid",
  github: "eco-rv",
  streak: 23,
  bestStreak: 41,
};

export const week: Day[] = [
  { date: "2026-12-02", commits: 4, workouts: [{ kind: "correr", minutes: 35, detail: "6 km" }] },
  { date: "2026-12-03", commits: 7, workouts: [] },
  { date: "2026-12-04", commits: 2, workouts: [{ kind: "gimnasio", minutes: 50, detail: "Pierna" }] },
  { date: "2026-12-05", commits: 5, workouts: [] },
  { date: "2026-12-06", commits: 9, workouts: [{ kind: "futbol", minutes: 60 }] },
  { date: "2026-12-07", commits: 3, workouts: [] },
  { date: "2026-12-08", commits: 6, workouts: [] },
];

export const goals = { commitDays: 7, workouts: 3 };

export const mission = {
  title: "Misión de hoy",
  parts: [
    { label: "Un commit", done: true },
    { label: "20 minutos de movimiento", done: false },
  ],
};

export const challenges: Challenge[] = [
  {
    id: 0,
    title: "60 días de commits y 3 entrenos por semana",
    sponsor: "Nube Norte",
    prize: 100,
    token: "USDC",
    winners: 1,
    maxWinners: 2,
    deadline: "2026-12-15",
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
    deadline: "2026-12-31",
    goal: { commitDays: 30, workoutsPerWeek: 2 },
  },
];

export const repos = ["aret-os", "elixir-os", "financeos"];
