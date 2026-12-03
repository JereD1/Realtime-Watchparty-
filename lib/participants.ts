// lib/participants.ts
// The teams in a tournament: everyone added to its groups, league, bracket or
// qualifiers in Realtime's admin, and anyone who has played a match in it.
// Pure, so tested.
import type { Match, Tournament } from "@/lib/realtime";

export type Participant = { team_id: string; group: string | null };

export function participants(t: Tournament, matches: Match[]): Participant[] {
  const out = new Map<string, Participant>();
  const add = (id: unknown, group: string | null = null) => {
    const tid = String(id ?? "");
    if (!/^[0-9a-f]{24}$/.test(tid)) return;
    const had = out.get(tid);
    if (!had) out.set(tid, { team_id: tid, group });
    else if (!had.group && group) had.group = group;
  };
  for (const g of t.group_stage?.groups ?? []) for (const id of g.teams ?? []) add(id, !g.name ? null : /^group\b/i.test(g.name) ? g.name : `Group ${g.name}`);
  for (const stage of [t.group_stage, t.league_stage, t.bracket_stage, t.qualifiers_stage]) for (const id of stage?.teams ?? []) add(id);
  for (const m of matches) {
    if (m.tournament?._id !== t._id) continue;
    add(m.team1?._id);
    add(m.team2?._id);
  }
  return [...out.values()];
}
