// lib/realtime.ts
// Tournaments, matches and stats come from the Realtime site's Watch Party API
// (/api/watchparty/...). Teams and players are the same ones Realtime has.
// Answers are kept for 30 seconds, so the site stays quick and Realtime isn't
// asked on every visit.
import "server-only";
import { versionOf } from "./version";

const BASE = (process.env.REALTIME_URL || "https://www.realtimeprod.com").replace(/\/$/, "");

export type Team = { _id: string; name: string; logo_url?: string | null; country?: string | null };
export type Player = { _id: string; name: string; team_id?: string | null; avatar_url?: string | null; headshot_url?: string | null; country?: string | null; team?: Team | null };
export type Stage = { teams?: string[]; type?: string; number_of_groups?: number; groups?: { name: string; teams: string[] }[] } | null;
export type Tournament = {
  _id: string; name: string; game?: string; start_date?: string | null; end_date?: string | null; prize_pool?: number | null;
  status?: string; bio?: string; header_image?: string; phases?: string[];
  group_stage?: Stage; bracket_stage?: Stage; league_stage?: Stage; qualifiers_stage?: Stage;
};
export type MatchTeam = { _id: string; name: string; logo_url?: string | null };
export type Match = {
  _id: string; tournament: { _id: string; name: string }; team1: MatchTeam; team2: MatchTeam;
  match_date?: string | null; round?: string | null; status: string; series_type?: string;
  series_score_team1?: number; series_score_team2?: number; winner_team_id?: string | null;
};
export type MatchMap = {
  _id: string; match_id: string; map_number: number; map_name?: string | null; game_mode?: string | null;
  team1_score?: number; team2_score?: number; winning_team_id?: string | null; status?: string;
};
export type Stat = {
  _id: string; match_map_id: string; player_id: string; team_id: string;
  kills?: number; deaths?: number; assists?: number; score?: number; impact?: number; mvp?: boolean; damage_dealt?: number;
};
export type Slot = { id: string; bracket_type?: string; round: number; position: number; match_id?: string | null; team1_id?: string | null; team2_id?: string | null; winner_id?: string | null; feeds_to?: string | null };
export type Bracket = { _id: string; tournament_id: string; bracket_type?: string; rounds?: number; subtitle?: string; slots?: Slot[] };
export type Standing = { team_id: string; team_name?: string; position?: number; matches_played?: number; wins?: number; losses?: number; draws?: number; map_wins?: number; map_losses?: number; points?: number };
export type LeagueTable = { _id: string; tournament_id: string; stage?: string; standings?: Standing[] };

/** Everything read from Realtime carries this tag, so it can all be renewed at once */
export const REALTIME_TAG = "realtime";

/**
 * One Watch Party API answer, or null when Realtime couldn't be reached.
 * `fresh` skips the 30-second copy (for checking whether anything changed).
 *
 * Asked without Realtime's ?cache=1: its CDN can keep an answer for up to two
 * and a half minutes, so a finished match took that long to show here. This
 * site's own 30-second copy (renewed as soon as /api/updates sees a change)
 * already keeps Realtime from being asked on every visit.
 */
async function get<T>(path: string, fresh = false): Promise<T | null> {
  try {
    const url = `${BASE}/api/watchparty${path}`;
    const res = await fetch(url, fresh ? { cache: "no-store" } : { next: { revalidate: 30, tags: [REALTIME_TAG] } });
    return res.ok ? ((await res.json()) as T) : null;
  } catch (error) {
    console.error(`Watch Party: could not read ${path} from Realtime`, error);
    return null;
  }
}

const id = (v: unknown) => (v && typeof v === "object" && "_id" in v ? String((v as { _id: unknown })._id) : String(v ?? ""));

export const getTournaments = async () => ((await get<Tournament[]>("/tournament")) ?? []).filter((t) => t.status !== "cancelled");

/**
 * What the site shows about matches and tournaments, boiled down to one short
 * string: it changes when a score, status, time, team or winner does.
 */
export async function realtimeVersion(fresh: boolean): Promise<string | null> {
  const [matches, tournaments] = await Promise.all([get<Match[]>("/matches", fresh), get<Tournament[]>("/tournament", fresh)]);
  if (!matches || !tournaments) return null;
  return versionOf(matches, tournaments);
}
export const getTournament = (tid: string) => (/^[0-9a-f]{24}$/.test(tid) ? get<Tournament>(`/tournament/${tid}`) : Promise.resolve(null));
export const getMatches = async () => ((await get<Match[]>("/matches")) ?? []).map((m) => ({ ...m, _id: id(m._id) }));
export const getTeams = async () => (await get<Team[]>("/teams")) ?? [];
export const getPlayers = async () => (await get<Player[]>("/players")) ?? [];
export const getMaps = async (q: { match_id?: string; tournament_id?: string }) =>
  ((await get<MatchMap[]>(`/match-maps?${new URLSearchParams(q)}`)) ?? []).map((m) => ({ ...m, match_id: id(m.match_id), winning_team_id: m.winning_team_id ? id(m.winning_team_id) : null }));
export const getStats = async (q: { tournament_id?: string; match_map_id?: string }) =>
  ((await get<Stat[]>(`/player-match-stats?${new URLSearchParams(q)}`)) ?? []).map((s) => ({ ...s, match_map_id: id(s.match_map_id), player_id: id(s.player_id), team_id: id(s.team_id) }));
export const getBrackets = async (tid: string) => (await get<Bracket[]>(`/brackets?tournament_id=${tid}`)) ?? [];
export const getTables = async (tid: string) => (await get<LeagueTable[]>(`/league-tables?tournament_id=${tid}`)) ?? [];

// ── Small helpers the pages share ──

/** Live first, then soonest; finished ones after, latest first */
export function order(matches: Match[]): Match[] {
  const time = (m: Match) => (m.match_date ? Date.parse(m.match_date) || 0 : 0);
  const rank = (m: Match) => (m.status === "live" ? 0 : m.status === "completed" ? 2 : 1);
  return [...matches].sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? time(b) - time(a) : time(a) - time(b)));
}
