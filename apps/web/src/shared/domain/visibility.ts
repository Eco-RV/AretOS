// Quién puede ver algo. La RLS de Postgres hace cumplir esto; aquí vive el vocabulario.
export type Visibility = "private" | "circle" | "members";

export const visibilityLabels: Record<Visibility, string> = {
  private: "Solo yo",
  circle: "Mis grupos",
  members: "Toda la red",
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });
