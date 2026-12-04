// lib/version.ts
// One short string for "what the site shows about matches and tournaments", so
// open pages can tell when something changed without downloading it all.
// Pure, so it can be tested.
import { createHash } from "node:crypto";

type Ref = { _id?: unknown } | string | null | undefined;
const idOf = (v: Ref) => (v && typeof v === "object" ? String(v._id ?? "") : String(v ?? ""));

type MatchLike = {
  _id: unknown; status?: string; match_date?: string | null; round?: string | null; series_type?: string;
  series_score_team1?: number; series_score_team2?: number; winner_team_id?: Ref;
  team1?: Ref; team2?: Ref; tournament?: Ref;
};
type TournamentLike = { _id: unknown; name?: string; status?: string; start_date?: string | null; end_date?: string | null; prize_pool?: number | null };

export function versionOf(matches: MatchLike[], tournaments: TournamentLike[]): string {
  const m = matches
    .map((x) => [idOf(x._id as Ref), x.status, x.match_date, x.round, x.series_type, x.series_score_team1, x.series_score_team2, idOf(x.winner_team_id), idOf(x.team1), idOf(x.team2), idOf(x.tournament)].join("|"))
    .sort();
  const t = tournaments.map((x) => [idOf(x._id as Ref), x.name, x.status, x.start_date, x.end_date, x.prize_pool].join("|")).sort();
  return createHash("sha1").update(m.join("\n")).update("\n--\n").update(t.join("\n")).digest("base64url").slice(0, 16);
}
