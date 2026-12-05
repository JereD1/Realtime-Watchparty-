// The tournament's bracket, player stats and prizes, drawn on the server for
// the panels that open over the streams when they fill the screen, so viewers
// can look without leaving. The live updates refresh them with the rest.
import 'server-only';
import { Empty } from './bits';
import BracketView from './BracketView';
import Leaders from './Leaders';
import PrizeTable from './PrizeTable';
import { getBrackets, getPlayers, getStats, getTeams, order, type Match } from '@/lib/realtime';
import { leaders } from '@/lib/tables';
import { getPrizes } from '@/lib/prizes';

export type Panel = { key: 'bracket' | 'stats' | 'prizes'; label: string; node: React.ReactNode };

export async function watchPanels(tid: string, allMatches: Match[]): Promise<Panel[]> {
  const [brackets, stats, players, teamList, prizes] = await Promise.all([
    getBrackets(tid), getStats({ tournament_id: tid }), getPlayers(), getTeams(), getPrizes(tid).catch(() => null),
  ]);
  const matches = order(allMatches.filter((m) => m.tournament?._id === tid && m.status !== 'cancelled'));
  const teams = new Map(teamList.map((t) => [t._id, t]));
  const list = leaders(stats).sort((a, b) => b.kd - a.kd || b.kills - a.kills);
  return [
    {
      key: 'bracket', label: 'Bracket',
      node: brackets.length ? <div className="space-y-10">{brackets.map((b) => <BracketView key={b._id} bracket={b} teams={teamList} matches={matches} />)}</div> : <Empty title="No bracket yet" />,
    },
    {
      key: 'stats', label: 'Stats',
      node: list.length ? <Leaders list={list} players={new Map(players.map((p) => [p._id, p]))} teams={teams} sortKey="kd" /> : <Empty title="No stats yet" text="Player stats appear once maps are played." />,
    },
    {
      key: 'prizes', label: 'Prizes',
      node: prizes?.rows.length ? <PrizeTable prizes={prizes} teams={teams} /> : <Empty title="Prizes haven’t been announced yet" />,
    },
  ];
}
