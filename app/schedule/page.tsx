import type { Metadata } from 'next';
import { SITE_IMAGE, share } from '@/lib/share';
import Link from 'next/link';
import { Empty, MatchRow, Unreachable } from '@/components/bits';
import LocalTime from '@/components/LocalTime';
import Upcoming from '@/components/Upcoming';
import { getMatches, getTournaments, order, type Match } from '@/lib/realtime';

export const metadata: Metadata = share('Schedule', 'Every match, when it starts in your time, and the results so far.', '/schedule', undefined, SITE_IMAGE);
export const revalidate = 30;

type Props = { searchParams: Promise<{ t?: string; show?: string }> };

/** Results by day, in UTC; each day's heading is then shown in the viewer's time zone */
function byDay(matches: Match[]) {
  const days = new Map<string, Match[]>();
  for (const m of matches) {
    const day = m.match_date ? new Date(m.match_date).toISOString().slice(0, 10) : 'TBD';
    days.set(day, [...(days.get(day) ?? []), m]);
  }
  return [...days.entries()];
}

export default async function SchedulePage({ searchParams }: Props) {
  const [{ t, show }, matches, tournaments] = await Promise.all([searchParams, getMatches(), getTournaments()]);
  const results = show === 'results';
  const picked = tournaments.find((x) => x._id === t) ?? null;
  const mine = matches.filter((m) => m.status !== 'cancelled' && (!picked || m.tournament?._id === picked._id));
  const list = order(mine.filter((m) => (results ? m.status === 'completed' : m.status !== 'completed')));
  const link = (q: { t?: string | null; show?: string | null }) => {
    const p = new URLSearchParams();
    const tt = q.t === undefined ? t : q.t, ss = q.show === undefined ? show : q.show;
    if (tt) p.set('t', tt);
    if (ss) p.set('show', ss);
    return `/schedule${p.size ? `?${p}` : ''}`;
  };
  const chip = (on: boolean) => `whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${on ? 'bg-panel2 text-ink shadow-[inset_0_0_0_1px_rgb(var(--line2))]' : 'text-muted hover:text-ink'}`;

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Schedule</h1>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 self-start rounded-lg border border-line bg-panel p-1">
          <Link href={link({ show: null })} className={chip(!results)}>Upcoming</Link>
          <Link href={link({ show: 'results' })} className={chip(results)}>Results</Link>
        </div>
        {tournaments.length > 1 && (
          <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-panel p-1">
            <Link href={link({ t: null })} className={chip(!picked)}>All</Link>
            {tournaments.map((x) => <Link key={x._id} href={link({ t: x._id })} className={chip(picked?._id === x._id)}>{x.name}</Link>)}
          </div>
        )}
      </div>

      <div className="mt-8">
        {!matches.length && !tournaments.length ? <Unreachable /> : !results ? (
          <Upcoming matches={list} now={Date.now()} showTournament={!picked} empty={{ title: 'Nothing scheduled', text: 'New matches show up here as soon as they’re added.' }} />
        ) : !list.length ? (
          <Empty title="No results yet" />
        ) : (
          <div className="max-w-4xl space-y-8">
            {byDay(list).map(([day, ms]) => (
              <section key={day}>
                <h2 className="mb-3 text-[15px] font-semibold text-muted">{day === 'TBD' ? 'Date to be confirmed' : <LocalTime iso={`${day}T12:00:00Z`} style="day" />}</h2>
                <div className="space-y-2">{ms.map((m) => <MatchRow key={m._id} m={m} showTournament={!picked} timeOnly />)}</div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
