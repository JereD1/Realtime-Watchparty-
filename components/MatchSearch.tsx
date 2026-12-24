'use client';
// A tournament's matches with a search box over them: type a team's name and
// only that team's matches stay. The search is kept in the address (?team=),
// so a filtered list can be shared, without reloading the page.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Match } from '@/lib/realtime';
import { Empty, Logo, MatchRow } from './bits';

// Lower case, accents and spacing ignored, so "qingjui" finds "Qing Jui Club"
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function MatchSearch({ matches, initial = '' }: { matches: Match[]; initial?: string }) {
  const [query, setQuery] = useState(initial);
  const q = fold(useDeferredValue(query));

  // Every team in these matches, for the suggestions under the box
  const teams = useMemo(() => {
    const all = new Map<string, NonNullable<Match['team1']>>();
    for (const m of matches) for (const t of [m.team1, m.team2]) if (t?._id && t.name) all.set(t._id, t);
    return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [matches]);

  const shown = useMemo(
    () => (q ? matches.filter((m) => [m.team1?.name, m.team2?.name].some((n) => n && fold(n).includes(q))) : matches),
    [matches, q],
  );
  const found = q ? teams.filter((t) => fold(t.name).includes(q)) : [];

  // Keep it in the address without asking the server for the page again
  useEffect(() => {
    const url = new URL(window.location.href);
    if (query.trim()) url.searchParams.set('team', query.trim());
    else url.searchParams.delete('team');
    window.history.replaceState(window.history.state, '', url);
  }, [query]);

  if (!matches.length) return <Empty title="No matches yet" />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="relative block w-full sm:max-w-sm">
          <span className="sr-only">Search for a team</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for a team" autoComplete="off" spellCheck={false}
            onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
            className="h-11 w-full rounded-lg border border-line bg-panel pl-10 pr-11 text-base text-ink placeholder:text-dim transition-colors focus:border-accent focus:outline-none sm:text-[15px] [&::-webkit-search-cancel-button]:hidden" />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear the search"
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        {q && (
          <p className="text-sm text-muted" aria-live="polite">
            {shown.length} {shown.length === 1 ? 'match' : 'matches'}
          </p>
        )}
      </div>

      {/* The teams it found: one tap narrows it to exactly that team */}
      {found.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {found.slice(0, 8).map((t) => (
            <button key={t._id} type="button" onClick={() => setQuery(t.name)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-medium text-muted transition-colors hover:border-line2 hover:text-ink">
              <Logo team={t} size={18} /> {t.name}
            </button>
          ))}
        </div>
      )}

      {shown.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 lg:grid-cols-2">{shown.map((m) => <MatchRow key={m._id} m={m} />)}</div>
      ) : (
        <Empty title={`No matches for “${query.trim()}”`} text="Check the spelling, or search for another team." />
      )}
    </div>
  );
}
