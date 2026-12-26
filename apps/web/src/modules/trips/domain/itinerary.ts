import { addDays, compare, type LocalDate } from "@/shared/domain/local-date";
import { fail, ok, type Result } from "@/shared/domain/visibility";
import { cleanLink } from "@/shared/domain/link";

export type IdeaStatus = "proposed" | "planned" | "discarded";
export type Idea = {
  id: string;
  author: string;
  title: string;
  link: string;
  status: IdeaStatus;
  day: LocalDate | null;
  position: number;
  reason: string;
  createdAt: string;
  votes: string[];
};

const MAX_DAYS = 60;

/** Los días del paseo. Sin fecha de regreso, solo el primero. */
export function tripDays(startsOn: LocalDate | null, endsOn: LocalDate | null): LocalDate[] {
  if (!startsOn) return [];
  const days = [startsOn];
  while (endsOn && days.length < MAX_DAYS && compare(days[days.length - 1], endsOn) < 0) days.push(addDays(days[days.length - 1], 1));
  return days;
}

export type ItineraryDay = { day: LocalDate; ideas: Idea[]; outside: boolean };
export type Itinerary = { proposed: Idea[]; days: ItineraryDay[]; discarded: Idea[] };

/** Propuestas por votos, ruta por día y descartadas. Si las fechas cambiaron, los días que quedaron fuera siguen a la vista. */
export function itinerary(ideas: Idea[], days: LocalDate[]): Itinerary {
  const planned = ideas.filter((i) => i.status === "planned" && i.day);
  const all = [...new Set([...days, ...planned.map((i) => i.day!)])].sort(compare);
  return {
    proposed: ideas
      .filter((i) => i.status === "proposed")
      .sort((a, b) => b.votes.length - a.votes.length || a.createdAt.localeCompare(b.createdAt)),
    days: all.map((day) => ({
      day,
      ideas: planned.filter((i) => i.day === day).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)),
      outside: !days.includes(day),
    })),
    discarded: ideas.filter((i) => i.status === "discarded"),
  };
}

/** Los ids del día con uno movido un lugar. Null si ya está en la orilla. */
export function moved(ideas: Idea[], id: string, step: -1 | 1): string[] | null {
  const ids = ideas.map((i) => i.id);
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

export type IdeaDraft = Pick<Idea, "title" | "link">;

export function validateIdea(d: IdeaDraft): Result<IdeaDraft> {
  const title = d.title.trim();
  if (!title) return fail("Escribí la idea");
  const link = cleanLink(d.link);
  return link.ok ? ok({ title, link: link.value }) : link;
}
