import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import StreamGrid from '@/components/StreamGrid';
import Upcoming from '@/components/Upcoming';
import { Empty, MatchRow } from '@/components/bits';
import { getMatches, getTournaments, order } from '@/lib/realtime';
import { liveStreams } from '@/lib/streams';

export const revalidate = 30;

export default async function WatchPage() {
  const [streams, matches, tournaments] = await Promise.all([liveStreams().catch(() => []), getMatches(), getTournaments()]);
  const sorted = order(matches.filter((m) => m.status !== 'cancelled'));
  // Not started yet (or only just past their time and not marked live yet)
  const since = Date.now() - 12 * 3600_000;
  const coming = sorted.filter((m) => m.status === 'live' || (m.status !== 'completed' && m.match_date && Date.parse(m.match_date) > since)).slice(0, 60);
  const recent = sorted.filter((m) => m.status === 'completed').slice(0, 4);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
      <StreamGrid initial={streams} live={sorted.filter((m) => m.status === 'live')} />

      <div className="mt-12">
        <Upcoming
          matches={coming}
          now={Date.now()}
          days={3}
          title="Upcoming Matches"
          showTournament
          empty={{ title: 'Nothing scheduled yet' }}
          more={{ href: '/schedule', label: 'Full schedule' }}
        />
      </div>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="results">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="results" className="text-xl font-semibold tracking-[-0.02em]">Latest results</h2>
            {recent.length > 0 && <Link href="/schedule?show=results" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">All results <ArrowRight className="h-3.5 w-3.5" /></Link>}
          </div>
          {recent.length ? <div className="space-y-2">{recent.map((m) => <MatchRow key={m._id} m={m} showTournament />)}</div> : <Empty title="No results yet" />}
        </section>

        <section aria-labelledby="events">
          <h2 id="events" className="mb-4 text-xl font-semibold tracking-[-0.02em]">Tournaments</h2>
          {tournaments.length ? (
            <ul className="space-y-2">
              {tournaments.map((t) => (
                <li key={t._id}>
                  <Link href={`/tournaments/${t._id}`} className="flex items-center gap-3 rounded-card border border-line bg-panel p-3 transition-colors hover:border-line2">
                    {t.header_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t.header_image} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" loading="lazy" />
                    ) : <span className="h-12 w-20 shrink-0 rounded-md bg-panel2" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{t.name}</span>
                      <span className="block text-[13px] capitalize text-muted">{t.status === 'live' ? <span className="text-live">Live</span> : t.status}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-dim" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No tournaments yet" />
          )}
        </section>
      </div>
    </main>
  );
}
