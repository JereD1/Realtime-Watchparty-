// A tournament's prize breakdown: each place, what each team there gets, and
// the teams once they've finished there.
import type { Team } from '@/lib/realtime';
import { money, placeLabel, spots, total, type Prizes } from '@/lib/prize-rules';
import { Logo } from './bits';

// Gold, silver and bronze for the top three
const MEDAL: Record<number, string> = { 1: 'text-[#f5c542]', 2: 'text-[#c9d1dc]', 3: 'text-[#d8945a]' };

export default function PrizeTable({ prizes, teams }: { prizes: Prizes; teams: Map<string, Team> }) {
  const sum = total(prizes.rows);
  return (
    <section className="mx-auto max-w-3xl">
      <div className="rounded-card border border-accent/30 bg-gradient-to-br from-accent/20 via-panel to-panel px-5 py-6 text-center sm:px-8 sm:py-8">
        <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-accent">Prize breakdown</p>
        <p className="mt-2 font-mono text-4xl font-bold tabular-nums tracking-tight text-accent sm:text-5xl">{money(sum, prizes.currency)}</p>
        <p className="mt-1 text-sm text-muted">in total, across {prizes.rows.reduce((n, r) => n + spots(r), 0)} places</p>
      </div>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-panel">
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] border-b border-line px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-dim sm:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.3fr)]">
          <span>Placement</span>
          <span className="text-right sm:text-left">Awarded (per team)</span>
          <span className="hidden sm:block">Team</span>
        </div>
        <ul>
          {prizes.rows.map((r) => {
            const open = spots(r) - r.teams.length;
            return (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.3fr)]">
                <span className={`text-[15px] font-bold ${MEDAL[r.from] ?? ''}`}>{placeLabel(r)}</span>
                <span className="text-right font-mono text-[15px] font-semibold tabular-nums text-accent sm:text-left">{money(r.amount, prizes.currency)}</span>
                <span className="col-span-2 flex flex-wrap gap-x-4 gap-y-1.5 sm:col-span-1">
                  {r.teams.map((id) => {
                    const team = teams.get(id);
                    return <span key={id} className="flex min-w-0 items-center gap-2"><Logo team={team} size={22} /><span className="truncate text-sm font-semibold">{team?.name ?? 'Team'}</span></span>;
                  })}
                  {open > 0 && <span className="text-[13px] text-dim">{r.teams.length ? `+${open} to be decided` : 'To be decided'}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
