import { describe, expect, it } from "vitest";
import { localDate } from "@/shared/domain/local-date";
import { eventsOn, validateEvent, zonedInstant, type CalendarEvent } from "./event";

const tz = "America/Costa_Rica";

const ev = (id: string, starts: string, ends: string | null = null, allDay = false): CalendarEvent => ({
  id,
  owner: "u",
  title: id,
  description: "",
  location: "",
  startsAt: new Date(starts),
  endsAt: ends ? new Date(ends) : null,
  allDay,
  visibility: "circle",
  groupId: null,
  rsvps: [],
});

describe("zonedInstant", () => {
  it("convierte hora de Costa Rica (UTC-6) a UTC", () => {
    expect(zonedInstant(localDate("2026-12-24"), "19:30", tz).toISOString()).toBe("2026-12-25T01:30:00.000Z");
  });
});

describe("eventsOn", () => {
  it("ubica el evento en el día local, no en el UTC", () => {
    const cena = ev("cena", "2026-12-25T01:30:00Z"); // 24 dic 7:30 p. m. en CR
    expect(eventsOn([cena], localDate("2026-12-24"), tz)).toHaveLength(1);
    expect(eventsOn([cena], localDate("2026-12-25"), tz)).toHaveLength(0);
  });

  it("incluye eventos de varios días", () => {
    const viaje = ev("viaje", "2026-12-26T15:00:00Z", "2026-12-28T15:00:00Z");
    expect(eventsOn([viaje], localDate("2026-12-27"), tz)).toHaveLength(1);
  });
});

describe("validateEvent", () => {
  it("exige grupo cuando la visibilidad es de un grupo", () => {
    const base = { title: "Asado", description: "", location: "", startsAt: new Date(), endsAt: null, allDay: false, visibility: "group" as const, groupId: null };
    expect(validateEvent(base).ok).toBe(false);
    expect(validateEvent({ ...base, groupId: "g1" }).ok).toBe(true);
  });

  it("limpia el grupo si no es visible por grupo", () => {
    const r = validateEvent({ title: "X", description: "", location: "", startsAt: new Date(), endsAt: null, allDay: false, visibility: "circle", groupId: "g1" });
    expect(r.ok && r.value.groupId).toBeNull();
  });
});
