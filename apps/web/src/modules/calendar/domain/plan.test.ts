import { describe, expect, it } from "vitest";
import { localDate } from "@/shared/domain/local-date";
import type { CalendarEvent, RsvpStatus } from "./event";
import { answerOf, dayLabel, goingTo, isOver, isPlanId, lineup, nextPlan, planTimes, upcomingPlans, whatsappLink } from "./plan";

const tz = "America/Costa_Rica";
const now = new Date("2026-12-25T18:00:00Z"); // 25 dic, mediodía en CR

const plan = (id: string, starts: string, extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id,
  owner: "ana",
  title: id,
  description: "",
  location: "",
  startsAt: new Date(starts),
  endsAt: null,
  allDay: false,
  visibility: "circle",
  groupId: null,
  rsvps: [],
  ...extra,
});
const says = (userId: string, status: RsvpStatus) => ({ userId, status });

describe("isOver", () => {
  it("con hora de fin, termina a esa hora", () => {
    const e = plan("a", "2026-12-25T15:00:00Z", { endsAt: new Date("2026-12-25T17:00:00Z") });
    expect(isOver(e, now, tz)).toBe(true);
    expect(isOver({ ...e, endsAt: new Date("2026-12-25T19:00:00Z") }, now, tz)).toBe(false);
  });

  it("sin hora de fin, dura hasta acabar el día local y no el UTC", () => {
    const e = plan("a", "2026-12-25T15:00:00Z");
    expect(isOver(e, new Date("2026-12-26T05:59:00Z"), tz)).toBe(false); // 11:59 p. m. en CR
    expect(isOver(e, new Date("2026-12-26T06:00:00Z"), tz)).toBe(true);
  });
});

describe("asistencia", () => {
  it("quien organiza va de primero, salvo que diga que no", () => {
    const e = plan("a", "2026-12-26T01:00:00Z", { rsvps: [says("beto", "going"), says("caro", "no"), says("dani", "maybe")] });
    expect(goingTo(e)).toEqual(["ana", "beto"]);
    expect(goingTo({ ...e, rsvps: [...e.rsvps, says("ana", "no")] })).toEqual(["beto"]);
    expect(goingTo({ ...e, rsvps: [...e.rsvps, says("ana", "going")] })).toEqual(["ana", "beto"]);
  });

  it("quien no respondió queda sin respuesta", () => {
    expect(answerOf(plan("a", "2026-12-26T01:00:00Z"), "beto")).toBeNull();
  });
});

describe("lineup", () => {
  const e = plan("a", "2026-12-26T01:00:00Z", { rsvps: [says("beto", "going"), says("caro", "no"), says("dani", "maybe"), says("yo", "going")] });
  const members = ["ana", "beto", "caro", "dani", "eli", "yo"];

  it("separa quién va de quién falta, sin contar a quien dijo que no", () => {
    expect(lineup(e, "yo", members, 8)).toEqual({ going: ["ana", "beto", "yo"], moreGoing: 0, pending: ["dani", "eli"], morePending: 0 });
  });

  it("sin grupo no hay pendientes", () => {
    expect(lineup(e, "yo", [], 8).pending).toEqual([]);
  });

  it("si no caben todos, me deja a la vista y cuenta el resto", () => {
    const many = { ...e, rsvps: [..."bcdefg"].map((u) => says(u, "going")).concat(says("yo", "going")) };
    expect(lineup(many, "yo", ["zoe"], 4)).toEqual({ going: ["ana", "b", "yo"], moreGoing: 5, pending: [], morePending: 1 });
  });
});

describe("próximos planes", () => {
  const past = plan("ayer", "2026-12-24T20:00:00Z");
  const mine = plan("privado", "2026-12-25T20:00:00Z", { visibility: "private" });
  const allDay = plan("cumple", "2026-12-25T06:00:00Z", { allDay: true });
  const later = plan("basquet", "2026-12-27T01:00:00Z");

  it("ordena por fecha, incluye el de hoy todo el día y deja fuera pasados y privados", () => {
    expect(upcomingPlans([later, past, mine, allDay], now, tz).map((e) => e.id)).toEqual(["cumple", "basquet"]);
  });

  it("la portada salta los planes a los que dije que no", () => {
    const declined = { ...allDay, rsvps: [says("beto", "no")] };
    expect(nextPlan([declined, later], "beto", now, tz)?.id).toBe("basquet");
    expect(nextPlan([declined, later], "caro", now, tz)?.id).toBe("cumple");
    expect(nextPlan([past, mine], "beto", now, tz)).toBeNull();
  });
});

describe("planTimes", () => {
  it("si termina después de medianoche, cae al día siguiente", () => {
    const t = planTimes(localDate("2026-12-31"), "20:00", "01:00", false, tz);
    expect(t.startsAt.toISOString()).toBe("2027-01-01T02:00:00.000Z");
    expect(t.endsAt?.toISOString()).toBe("2027-01-01T07:00:00.000Z");
  });

  it("todo el día empieza a medianoche local y no lleva fin", () => {
    expect(planTimes(localDate("2026-12-31"), "20:00", "21:00", true, tz)).toEqual({ startsAt: new Date("2026-12-31T06:00:00Z"), endsAt: null });
  });
});

it("dayLabel dice hoy, mañana o la fecha", () => {
  const today = localDate("2026-12-31");
  expect(dayLabel(today, today)).toBe("Hoy");
  expect(dayLabel(localDate("2027-01-01"), today)).toBe("Mañana");
  expect(dayLabel(localDate("2027-01-02"), today)).toMatch(/^Sábado.*2 de enero.*2027/);
});

describe("enlace para compartir", () => {
  const id = "3f2b8c1e-0000-4000-8000-000000000001";

  it("el mensaje lleva solo el enlace, sin datos del plan", () => {
    const text = new URL(whatsappLink("https://aret.example", id)).searchParams.get("text");
    expect(text).toBe(`Te paso un plan en Aret: https://aret.example/planes/${id}`);
  });

  it("reconoce identificadores válidos", () => {
    expect(isPlanId(id)).toBe(true);
    for (const bad of ["", "1", `${id}x`, undefined, "../feed"]) expect(isPlanId(bad)).toBe(false);
  });
});
