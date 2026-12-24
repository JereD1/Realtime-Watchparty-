// The tournament's players by K/D, kills or maps: on the tournament's Stats tab,
// and in a panel over the streams when they fill the screen.
import Link from 'next/link';
import type { Player, Team } from '@/lib/realtime';
import type { Leader } from '@/lib/tables';
import { Logo } from './bits';

export type SortKey = 'kd' | 'kills' | 'maps';

/** `sortHref`: the columns sort by link (the tournament page); without it they're plain headings */
export default function Leaders({ list, players, teams, sortKey, sortHref }: {
  list: Leader[]; players: Map<string, Player>; teams: Map<string, Team>; sortKey: SortKey; sortHref?: (k: SortKey) => string;
}) {
  const head = (k: SortKey, label: string) => (
    <th className={`px-1.5 text-right font-medium sm:px-2 ${k === 'maps' ? 'hidden min-[380px]:table-cell' : ''}`}>
      {sortHref ? <Link href={sortHref(k)} className={`-mx-2 inline-flex h-10 items-center px-2 ${sortKey === k ? 'text-ink' : 'hover:text-ink'}`}>{label}</Link> : <span className={sortKey === k ? 'text-ink' : ''}>{label}</span>}
    </th>
  );
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-panel">
      <table className="w-full text-[15px]">
        <thead className="text-[13px] text-muted">
          <tr><th className="w-8 py-2 pl-3 pr-1 text-left font-medium sm:pr-3">#</th><th className="px-1.5 py-2 text-left font-medium sm:px-2">Player</th>{head('maps', 'Maps')}{head('kills', 'Kills')}<th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Deaths</th>{head('kd', 'K/D')}<th className="py-2 pl-1.5 pr-3 text-right font-medium sm:px-3">MVPs</th></tr>
        </thead>
        <tbody>
          {list.map((l, i) => {
            const p = players.get(l.player_id), team = teams.get(l.team_id);
            return (
              <tr key={l.player_id} className="border-t border-line">
                <td className="py-2.5 pl-3 pr-1 font-mono text-dim sm:pr-3">{i + 1}</td>
                <td className="px-1.5 py-2.5 sm:px-2"><span className="flex items-center gap-2 sm:gap-2.5"><Logo team={team} size={26} /><span className="min-w-0"><span className="block font-medium leading-tight [overflow-wrap:anywhere]">{p?.name ?? 'Player'}</span><span className="block text-[13px] leading-snug text-dim [overflow-wrap:anywhere]">{team?.name}</span></span></span></td>
                <td className="hidden px-1.5 py-2.5 text-right font-mono tabular-nums text-muted min-[380px]:table-cell sm:px-2">{l.maps}</td>
                <td className="px-1.5 py-2.5 text-right font-mono tabular-nums sm:px-2">{l.kills}</td>
                <td className="hidden px-2 py-2.5 text-right font-mono tabular-nums text-muted sm:table-cell">{l.deaths}</td>
                <td className={`px-1.5 py-2.5 sm:px-2 text-right font-mono font-semibold tabular-nums ${l.kd >= 1 ? 'text-win' : 'text-muted'}`}>{l.kd.toFixed(2)}</td>
                <td className="py-2.5 pl-1.5 pr-3 text-right font-mono tabular-nums text-muted sm:px-3">{l.mvps}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
