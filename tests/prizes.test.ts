import { describe, expect, it } from "vitest";
import { checkPrizes, money, ordinal, placeLabel, placeShort, placesOf, total } from "@/lib/prize-rules";
import { participants } from "@/lib/participants";
import type { Match, Tournament } from "@/lib/realtime";

const A = "a".repeat(24), B = "b".repeat(24), C = "c".repeat(24), D = "d".repeat(24);
let n = 0;
const id = () => `id-${++n}`;

describe("place names", () => {
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
  });
  it("names one place or a range", () => {
    expect(placeLabel({ from: 1, to: 1 })).toBe("1st place");
    expect(placeLabel({ from: 5, to: 6 })).toBe("5th to 6th place");
    expect(placeShort({ from: 9, to: 12 })).toBe("9th–12th");
  });
  it("formats money", () => {
    expect(money(200000, "USD")).toBe("$200,000");
    expect(money(12500, "USD")).toBe("$12,500");
  });
});

describe("checking prizes", () => {
  const world = [[1, 1, 200000], [2, 2, 100000], [3, 3, 55000], [4, 4, 30000], [5, 6, 20000], [7, 8, 12500], [9, 12, 7500], [13, 16, 5000]];
  it("adds up a 16-team breakdown", () => {
    const r = checkPrizes({ currency: "USD", rows: world.map(([from, to, amount]) => ({ from, to, amount, teams: [] })) }, id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(total(r.prizes.rows)).toBe(500000);
  });
  it("sorts the places and keeps the teams", () => {
    const r = checkPrizes({ currency: "usd", rows: [{ from: 2, to: 2, amount: 10, teams: [B] }, { from: 1, amount: "20", teams: [A] }] }, id);
    expect(r).toMatchObject({ ok: true, prizes: { currency: "USD", rows: [{ from: 1, to: 1, amount: 20, teams: [A] }, { from: 2, to: 2, amount: 10, teams: [B] }] } });
  });
  it("refuses what doesn't make sense", () => {
    const bad = (rows: unknown[], currency = "USD") => checkPrizes({ currency, rows }, id);
    expect(bad([{ from: 1, to: 2, amount: 5, teams: [] }, { from: 2, to: 3, amount: 5, teams: [] }])).toMatchObject({ ok: false, message: expect.stringContaining("overlap") });
    expect(bad([{ from: 3, to: 2, amount: 5, teams: [] }])).toMatchObject({ ok: false });
    expect(bad([{ from: 0, to: 0, amount: 5, teams: [] }])).toMatchObject({ ok: false });
    expect(bad([{ from: 1, to: 1, amount: null, teams: [] }])).toMatchObject({ ok: false });
    expect(bad([{ from: 1, to: 1, amount: -1, teams: [] }])).toMatchObject({ ok: false });
    expect(bad([{ from: 1, to: 1, amount: 5, teams: [A, B] }])).toMatchObject({ ok: false, message: expect.stringContaining("room for 1 team") });
    expect(bad([{ from: 1, to: 1, amount: 5, teams: [A] }, { from: 2, to: 2, amount: 5, teams: [A] }])).toMatchObject({ ok: false, message: expect.stringContaining("another place") });
    expect(bad([{ from: 1, to: 1, amount: 5, teams: ["not-a-team"] }])).toMatchObject({ ok: false });
    expect(bad([], "XYZ")).toMatchObject({ ok: false });
  });
  it("finds each team's place", () => {
    const places = placesOf({ currency: "USD", rows: [{ id: "x", from: 5, to: 6, amount: 1, teams: [C, D] }] });
    expect(places.get(D)?.from).toBe(5);
    expect(places.has(A)).toBe(false);
  });
});

describe("the teams in a tournament", () => {
  it("takes groups first, then every stage, then anyone who played", () => {
    const t = { _id: "t", name: "T", group_stage: { groups: [{ name: "A", teams: [A] }, { name: "Group B", teams: [B] }] }, bracket_stage: { teams: [A, C] } } as Tournament;
    const m: Match = { _id: "m", tournament: { _id: "t", name: "T" }, team1: { _id: C, name: "c" }, team2: { _id: D, name: "d" }, status: "upcoming" };
    const other: Match = { ...m, _id: "o", tournament: { _id: "x", name: "X" }, team1: { _id: "e".repeat(24), name: "e" } };
    expect(participants(t, [m, other])).toEqual([
      { team_id: A, group: "Group A" },
      { team_id: B, group: "Group B" },
      { team_id: C, group: null },
      { team_id: D, group: null },
    ]);
  });
});
