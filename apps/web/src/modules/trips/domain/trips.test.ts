import { describe, expect, it } from "vitest";
import { localDate } from "@/shared/domain/local-date";
import { estimate, validateCost } from "./estimate";
import { estimateCases } from "./estimate.cases";
import { itinerary, moved, tripDays, type Idea } from "./itinerary";
import { cleanLink } from "@/shared/domain/link";
import { money, parseMoney } from "./money";
import { monthsBetween, savingsPlan } from "./savings";
import { countdown, nextTrip, phaseOf, shiftEnd, sortTrips, tripWhatsapp, validateTrip, type Trip } from "./trip";

const d = localDate;
const today = d("2026-12-26");

describe("estimado por persona", () => {
  it.each(estimateCases)("$name", ({ people, usdRate, costs, perPerson }) => {
    const e = estimate(costs, { people, usdRate });
    if (perPerson === null) expect(e.status).toBe(costs.length ? "missing-rate" : "empty");
    else expect(e).toEqual({ status: "ready", perPerson: expect.closeTo(perPerson, 4) });
  });

  it("un gasto necesita nombre, monto y enlace web", () => {
    const draft = { category: "lodging", label: " Hotel ", amount: 1, currency: "CRC", split: "person", link: "hotel.test/x", pricedOn: today } as const;
    expect(validateCost(draft)).toMatchObject({ ok: true, value: { label: "Hotel", link: "https://hotel.test/x" } });
    expect(validateCost({ ...draft, amount: 0 }).ok).toBe(false);
    expect(validateCost({ ...draft, label: " " }).ok).toBe(false);
  });
});

describe("ahorro", () => {
  it("₡300.000 en 6 meses son ₡50.000 al mes", () => {
    expect(savingsPlan(300000, 0, today, d("2027-06-26"))).toEqual({ status: "monthly", remaining: 300000, months: 6, perMonth: 50000 });
  });

  it("descuenta lo ahorrado y redondea hacia arriba para que alcance", () => {
    expect(savingsPlan(300000, 100000, today, d("2027-03-26"))).toMatchObject({ remaining: 200000, perMonth: 66700 });
  });

  it("con menos de un mes, es todo de una vez", () => {
    expect(savingsPlan(90000, 0, today, d("2027-01-05"))).toMatchObject({ months: 1, perMonth: 90000 });
  });

  it("sin fecha, vencida o cumplida", () => {
    expect(savingsPlan(100, 0, today, null).status).toBe("no-date");
    expect(savingsPlan(100, 0, today, d("2026-12-25")).status).toBe("late");
    expect(savingsPlan(100, 150, today, null).status).toBe("done");
  });

  it("cuenta meses completos, también a fin de mes", () => {
    expect(monthsBetween(d("2026-12-26"), d("2027-01-25"))).toBe(0);
    expect(monthsBetween(d("2027-01-31"), d("2027-02-28"))).toBe(1);
    expect(monthsBetween(d("2026-12-26"), d("2028-01-26"))).toBe(13);
  });
});

describe("montos", () => {
  it("escribe con puntos", () => {
    expect(money(300000)).toBe("₡300.000");
    expect(money(1200.5, "USD")).toBe("$1.200,50");
    expect(money(850, "USD")).toBe("$850");
  });

  it.each([
    ["300.000", 300000],
    ["300,000", 300000],
    ["₡ 1.250.000", 1250000],
    ["1.200,50", 1200.5],
    ["1200.5", 1200.5],
    ["85", 85],
    ["", null],
    ["-5", null],
    ["mucho", null],
  ])("lee %j", (text, value) => expect(parseMoney(text)).toBe(value));
});

it("un enlace solo puede ser web", () => {
  expect(cleanLink("")).toEqual({ ok: true, value: "" });
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://x.test", "https://"]) expect(cleanLink(bad).ok).toBe(false);
});

describe("itinerario", () => {
  const idea = (id: string, over: Partial<Idea> = {}): Idea => ({ id, author: "ana", title: id, link: "", status: "proposed", day: null, position: 0, reason: "", createdAt: id, votes: [], ...over });
  const days = tripDays(d("2027-03-14"), d("2027-03-15"));

  it("propuestas por votos, ruta por día y descartadas aparte", () => {
    const plan = itinerary(
      [idea("a"), idea("b", { votes: ["x"] }), idea("c", { status: "planned", day: days[0], position: 2 }), idea("d", { status: "planned", day: days[0], position: 1 }), idea("e", { status: "discarded", reason: "caro" })],
      days,
    );
    expect(plan.proposed.map((i) => i.id)).toEqual(["b", "a"]);
    expect(plan.days.map((x) => x.ideas.map((i) => i.id))).toEqual([["d", "c"], []]);
    expect(plan.discarded).toHaveLength(1);
  });

  it("si cambian las fechas, lo que quedó fuera no se pierde", () => {
    const plan = itinerary([idea("a", { status: "planned", day: d("2027-03-20") })], days);
    expect(plan.days.map((x) => [x.day, x.outside])).toEqual([["2027-03-14", false], ["2027-03-15", false], ["2027-03-20", true]]);
  });

  it("mueve un lugar, sin salirse", () => {
    const list = [idea("a"), idea("b"), idea("c")];
    expect(moved(list, "c", -1)).toEqual(["a", "c", "b"]);
    expect(moved(list, "a", -1)).toBeNull();
    expect(moved(list, "c", 1)).toBeNull();
  });
});

describe("paseo", () => {
  const trip = (id: string, over: Partial<Trip> = {}): Trip => ({
    id, owner: "ana", groupId: "g", destination: id, description: "", startsOn: null, endsOn: null, saveBy: null, people: 4, usdRate: null, members: [], ...over,
  });

  it("valida fechas, personas y tipo de cambio", () => {
    const base = trip("Hotel", { startsOn: d("2027-03-14"), endsOn: d("2027-03-16") });
    expect(validateTrip(base).ok).toBe(true);
    expect(validateTrip({ ...base, startsOn: null, endsOn: null }).ok).toBe(true);
    const bad: Partial<Trip>[] = [{ destination: " " }, { groupId: "" }, { startsOn: null }, { endsOn: d("2027-03-13") }, { endsOn: d("2027-06-01") }, { saveBy: d("2027-03-15") }, { people: 0 }, { people: 2.5 }, { usdRate: 0 }];
    for (const over of bad) expect(validateTrip({ ...base, ...over }).ok, JSON.stringify(over)).toBe(false);
  });

  it("en portada va el más cercano al que no dije que no; sin fecha, al final", () => {
    const near = trip("near", { startsOn: d("2027-01-02"), members: [{ userId: "yo", status: "no" }] });
    const far = trip("far", { startsOn: d("2027-08-01") });
    const past = trip("past", { startsOn: d("2026-12-01"), endsOn: d("2026-12-25") });
    const all = [trip("undated"), far, past, near];
    expect(sortTrips(all, today).upcoming.map((t) => t.id)).toEqual(["near", "far", "undated"]);
    expect(nextTrip(all, "yo", today)?.id).toBe("far");
    expect(phaseOf(past, today)).toBe("past");
    expect(phaseOf({ ...past, endsOn: today }, today)).toBe("ongoing");
    expect(countdown(near, today)).toBe("Faltan 7 días");
  });

  it("al mover la salida, conserva la duración", () => {
    expect(shiftEnd({ startsOn: d("2027-03-14"), endsOn: d("2027-03-16") }, d("2027-04-01"))).toBe("2027-04-03");
  });

  it("el mensaje para compartir no cuenta a dónde van", () => {
    expect(decodeURIComponent(tripWhatsapp("https://aret.test", "1"))).toBe("https://wa.me/?text=Te paso un paseo en Aret: https://aret.test/paseos/1");
  });
});
