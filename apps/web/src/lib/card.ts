// Datos de la tarjeta compartible, codificados en la URL para que la imagen se genere sin base de datos.

export type CardData = {
  login: string;
  streak: number;
  best: number;
  commits: number[]; // 7 días, de más viejo a hoy
  minutes: number[]; // 7 días
};

const clampInt = (v: unknown, max = 100_000) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};

const list = (v: string | null) => {
  const items = (v ?? "").split(",").slice(0, 7).map((x) => clampInt(x, 10_000));
  while (items.length < 7) items.unshift(0);
  return items;
};

export function encodeCard(d: CardData) {
  const p = new URLSearchParams({
    u: d.login,
    s: String(d.streak),
    b: String(d.best),
    c: d.commits.join(","),
    m: d.minutes.join(","),
  });
  return p.toString();
}

export function decodeCard(p: URLSearchParams): CardData {
  const login = (p.get("u") ?? "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39) || "dev";
  return {
    login,
    streak: clampInt(p.get("s"), 3650),
    best: clampInt(p.get("b"), 3650),
    commits: list(p.get("c")),
    minutes: list(p.get("m")),
  };
}

export function cardSummary(d: CardData) {
  const commits = d.commits.reduce((a, b) => a + b, 0);
  const minutes = d.minutes.reduce((a, b) => a + b, 0);
  const sessions = d.minutes.filter((m) => m > 0).length;
  const headline =
    d.streak === 0 ? "Esta semana arranca la racha." : `${d.streak} ${d.streak === 1 ? "día seguido" : "días seguidos"} con commits.`;
  return { commits, minutes, sessions, headline };
}
