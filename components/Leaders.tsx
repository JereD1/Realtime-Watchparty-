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
    <th className="px-2 py-2 text-right font-medium">
      {sortHref ? <Link href={sortHref(k)} className={sortKey === k ? 'text-ink' : 'hover:text-ink'}>{label}</Link> : <span className={sortKey === k ? 'text-ink' : ''}>{label}</span>}
    </th>
  );
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-panel">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="text-[11px] uppercase tracking-wider text-dim">
          <tr><th className="w-8 px-3 py-2 text-left font-medium">#</th><th className="px-2 py-2 text-left font-medium">Player</th>{head('maps', 'Maps')}{head('kills', 'Kills')}<th className="px-2 py-2 text-right font-medium">Deaths</th>{head('kd', 'K/D')}<th className="px-3 py-2 text-right font-medium">MVPs</th></tr>
        </thead>
        <tbody>
          {list.map((l, i) => {
            const p = players.get(l.player_id), team = teams.get(l.team_id);
            return (
              <tr key={l.player_id} className="border-t border-line">
                <td className="px-3 py-2.5 font-mono text-dim">{i + 1}</td>
                <td className="px-2 py-2.5"><span className="flex items-center gap-2.5"><Logo team={team} size={20} /><span className="min-w-0"><span className="block truncate font-medium">{p?.name ?? 'Player'}</span><span className="block truncate text-[12px] text-dim">{team?.name}</span></span></span></td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{l.maps}</td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums">{l.kills}</td>
                <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{l.deaths}</td>
                <td className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${l.kd >= 1 ? 'text-win' : 'text-muted'}`}>{l.kd.toFixed(2)}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted">{l.mvps}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
