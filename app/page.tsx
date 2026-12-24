import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import StreamGrid from '@/components/StreamGrid';
import Upcoming from '@/components/Upcoming';
import TheaterRail from '@/components/TheaterRail';
import { watchPanels } from '@/components/WatchPanels';
import { Empty, MatchRow } from '@/components/bits';
import { getMaps, getMatches, getTournaments, order, type MatchMap } from '@/lib/realtime';
import { liveStreams } from '@/lib/streams';
import { share } from '@/lib/share';
import { sized } from '@/lib/image-url';

export const revalidate = 30;

export async function generateMetadata(): Promise<Metadata> {
  const [matches, tournaments] = await Promise.all([getMatches().catch(() => []), getTournaments().catch(() => [])]);
  const live = order(matches.filter((m) => m.status === 'live'));
  const t = tournaments.find((x) => x.status === 'live') ?? tournaments[0];
  const title = t ? `Watch Party: ${t.name}` : 'Watch Party';
  const score = live.map((m) => `${m.team1?.name ?? 'TBD'} ${m.series_score_team1 ?? 0}–${m.series_score_team2 ?? 0} ${m.team2?.name ?? 'TBD'}`).join(', ');
  const description = live.length
    ? `Live now: ${score}. Watch the streams together, with the schedule, brackets and stats.`
    : `Watch the streams together, with the schedule, brackets, stats and prizes${t ? ` for ${t.name}` : ''}.`;
  return { ...share(title, description, '/', title), title: { absolute: title } };
}

export default async function WatchPage() {
  const [streams, matches, tournaments] = await Promise.all([liveStreams().catch(() => []), getMatches(), getTournaments()]);
  const sorted = order(matches.filter((m) => m.status !== 'cancelled'));
  // Not started yet (or only just past their time and not marked live yet)
  const since = Date.now() - 12 * 3600_000;
  const coming = sorted.filter((m) => m.status === 'live' || (m.status !== 'completed' && m.match_date && Date.parse(m.match_date) > since)).slice(0, 60);
  const recent = sorted.filter((m) => m.status === 'completed').slice(0, 4);
  const live = sorted.filter((m) => m.status === 'live');
  // The tournament being played: the live match's, else the live one, else the latest
  const current = tournaments.find((t) => t._id === live[0]?.tournament?._id) ?? tournaments.find((t) => t.status === 'live') ?? tournaments[0];
  // Its bracket, stats and prizes, for the panels over the streams in full screen
  // and the live matches' maps, for their cards there
  const [panels, liveMaps] = await Promise.all([
    current ? watchPanels(current._id, matches) : [],
    Promise.all(live.map(async (m) => [m._id, await getMaps({ match_id: m._id }).catch((): MatchMap[] => [])] as const)).then(Object.fromEntries),
  ]);
  const rail = (
    <TheaterRail live={live} next={coming.filter((m) => m.status !== 'live').slice(0, 4)} recent={recent}
      tournament={tournaments.find((t) => t.status === 'live') ?? tournaments[0]} />
  );
  // Theater mode shows these in its rail instead (on screens wide enough for one)
  const theaterHides = 'lg:[html[data-theater]_&]:hidden';

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-5 sm:px-6 sm:pt-8 lg:[html[data-theater]_&]:max-w-[1760px]">
      <h1 className="sr-only">Watch Party{current ? `: ${current.name}` : ''}</h1>
      <StreamGrid initial={streams} live={live} liveMaps={liveMaps} side={rail} panels={panels}
        art={(tournaments.find((t) => t.status === 'live' && t.header_image) ?? tournaments.find((t) => t.header_image))?.header_image} />

      <div className={`mt-12 sm:mt-16 ${theaterHides}`}>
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

      <div className={`mt-12 grid sm:mt-16 grid-cols-[minmax(0,1fr)] gap-12 lg:gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] ${theaterHides}`}>
        <section aria-labelledby="results">
          <div className="mb-3 flex min-h-[44px] items-center justify-between gap-3">
            <h2 id="results" className="text-section font-semibold tracking-[-0.03em]">Latest results</h2>
            {recent.length > 0 && <Link href="/schedule?show=results" className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-muted hover:text-ink">All results <ArrowRight className="h-3.5 w-3.5" /></Link>}
          </div>
          {recent.length ? <div className="space-y-2">{recent.map((m) => <MatchRow key={m._id} m={m} showTournament />)}</div> : <Empty title="No results yet" />}
        </section>

        <section aria-labelledby="events">
          <h2 id="events" className="mb-3 flex min-h-[44px] items-center text-section font-semibold tracking-[-0.03em]">Tournaments</h2>
          {tournaments.length ? (
            <ul className="space-y-2">
              {tournaments.map((t) => (
                <li key={t._id}>
                  <Link href={`/tournaments/${t._id}`} className="flex items-center gap-3 rounded-card border border-line bg-panel p-3 transition-colors hover:border-line2">
                    {t.header_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={sized(t.header_image, 80)} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" loading="lazy" />
                    ) : <span className="h-12 w-20 shrink-0 rounded-md bg-panel2" />}
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-semibold leading-snug">{t.name}</span>
                      <span className="mt-0.5 block text-sm capitalize text-muted">{t.status === 'live' ? <span className="text-live">Live</span> : t.status}</span>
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
