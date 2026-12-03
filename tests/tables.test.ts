import { describe, expect, it } from "vitest";
import { leaders, standings } from "@/lib/tables";
import type { Match, MatchMap, Stat } from "@/lib/realtime";

const m = (id: string, a: string, b: string, s1: number, s2: number, status = "completed"): Match => ({ _id: id, tournament: { _id: "t", name: "T" }, team1: { _id: a, name: a }, team2: { _id: b, name: b }, status, series_score_team1: s1, series_score_team2: s2 });

describe("standings", () => {
  it("counts wins and maps between the group's teams", () => {
    const matches = [m("1", "A", "B", 2, 1), m("2", "B", "C", 2, 0), m("3", "A", "C", 0, 2), m("4", "A", "Z", 2, 0), m("5", "A", "B", 0, 0, "scheduled")];
    const maps: MatchMap[] = [{ _id: "x", match_id: "1", map_number: 1, winning_team_id: "A" }, { _id: "y", match_id: "1", map_number: 2, winning_team_id: "B" }, { _id: "z", match_id: "1", map_number: 3, winning_team_id: "A" }];
    const rows = standings(["A", "B", "C"], matches, maps);
    // All three won one; B has the best map difference (+1), then C (0), then A (-1).
    // The match against Z (not in the group) and the scheduled one don't count.
    expect(rows.map((r) => [r.team_id, r.played, r.wins, r.losses, r.mapWins, r.mapLosses])).toEqual([
      ["B", 2, 1, 1, 3, 2], ["C", 2, 1, 1, 2, 2], ["A", 2, 1, 1, 2, 3],
    ]);
  });
});

describe("player totals", () => {
  it("adds up maps, kills and MVPs", () => {
    const s = (p: string, k: number, d: number, mvp = false): Stat => ({ _id: p + k, match_map_id: "m", player_id: p, team_id: "A", kills: k, deaths: d, mvp });
    const [ace] = leaders([s("ace", 20, 10, true), s("ace", 10, 10), s("bo", 5, 0)]).filter((l) => l.player_id === "ace");
    expect(ace).toMatchObject({ maps: 2, kills: 30, deaths: 20, mvps: 1 });
    expect(ace.kd).toBeCloseTo(1.5);
    expect(leaders([s("bo", 5, 0)])[0].kd).toBe(5);
  });
});
