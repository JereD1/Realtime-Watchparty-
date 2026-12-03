import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import StreamGrid from '@/components/StreamGrid';
import { Empty, MatchRow } from '@/components/bits';
import { getMatches, getTournaments, order } from '@/lib/realtime';
import { liveStreams } from '@/lib/streams';

export const revalidate = 30;

export default async function WatchPage() {
  const [streams, matches, tournaments] = await Promise.all([liveStreams().catch(() => []), getMatches(), getTournaments()]);
  const sorted = order(matches.filter((m) => m.status !== 'cancelled'));
  const live = sorted.filter((m) => m.status === 'live');
  const next = sorted.filter((m) => m.status !== 'live' && m.status !== 'completed').slice(0, 6);
  const recent = sorted.filter((m) => m.status === 'completed').slice(0, 4);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8">
      <StreamGrid initial={streams} />

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="up-next">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="up-next" className="text-xl font-semibold tracking-[-0.02em]">{live.length ? 'Live and up next' : 'Up next'}</h2>
            <Link href="/schedule" className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink">Full schedule <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {live.length + next.length ? (
            <div className="space-y-2">{[...live, ...next].map((m) => <MatchRow key={m._id} m={m} showTournament />)}</div>
          ) : (
            <Empty title="Nothing scheduled yet" />
          )}
          {recent.length > 0 && (
            <>
              <h3 className="mb-3 mt-8 text-[15px] font-semibold text-muted">Latest results</h3>
              <div className="space-y-2">{recent.map((m) => <MatchRow key={m._id} m={m} showTournament />)}</div>
            </>
          )}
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
