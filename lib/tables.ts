// lib/tables.ts
// Standings and player stats worked out from the matches. Pure, so tested.
import type { Match, MatchMap, Stat } from "@/lib/realtime";

export type Row = { team_id: string; played: number; wins: number; losses: number; mapWins: number; mapLosses: number };

/** A table for these teams from their finished matches against each other */
export function standings(teamIds: string[], matches: Match[], maps: MatchMap[]): Row[] {
  const rows = new Map(teamIds.map((id) => [id, { team_id: id, played: 0, wins: 0, losses: 0, mapWins: 0, mapLosses: 0 }]));
  const mapsOf = new Map<string, MatchMap[]>();
  for (const mm of maps) mapsOf.set(mm.match_id, [...(mapsOf.get(mm.match_id) ?? []), mm]);
  for (const m of matches) {
    const a = rows.get(m.team1?._id), b = rows.get(m.team2?._id);
    if (m.status !== "completed" || !a || !b) continue;
    const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
    a.played++; b.played++;
    if (s1 > s2) { a.wins++; b.losses++; } else if (s2 > s1) { b.wins++; a.losses++; }
    // Map counts: the maps played, or the series score when they weren't entered
    const played = mapsOf.get(m._id) ?? [];
    const w1 = played.length ? played.filter((x) => x.winning_team_id === m.team1._id).length : s1;
    const w2 = played.length ? played.filter((x) => x.winning_team_id === m.team2._id).length : s2;
    a.mapWins += w1; a.mapLosses += w2; b.mapWins += w2; b.mapLosses += w1;
  }
  return [...rows.values()].sort((x, y) => y.wins - x.wins || (y.mapWins - y.mapLosses) - (x.mapWins - x.mapLosses) || x.losses - y.losses);
}

export type Leader = { player_id: string; team_id: string; maps: number; kills: number; deaths: number; assists: number; mvps: number; kd: number };

/** Each player's totals across the tournament */
export function leaders(stats: Stat[]): Leader[] {
  const by = new Map<string, Leader>();
  for (const s of stats) {
    const l = by.get(s.player_id) ?? { player_id: s.player_id, team_id: s.team_id, maps: 0, kills: 0, deaths: 0, assists: 0, mvps: 0, kd: 0 };
    l.maps++;
    l.kills += s.kills ?? 0;
    l.deaths += s.deaths ?? 0;
    l.assists += s.assists ?? 0;
    if (s.mvp) l.mvps++;
    by.set(s.player_id, l);
  }
  return [...by.values()].map((l) => ({ ...l, kd: l.deaths ? l.kills / l.deaths : l.kills }));
}
