import type { Metadata } from 'next';
import { SITE_IMAGE, share } from '@/lib/share';
import Link from 'next/link';
import { Empty } from '@/components/bits';
import { getTournaments } from '@/lib/realtime';
import { wide } from '@/lib/image-url';

export const metadata: Metadata = share('Tournaments', 'The tournaments on Watch Party, with their schedules, groups, brackets, stats and prizes.', '/tournaments', undefined, SITE_IMAGE);
export const revalidate = 60;

const when = (d?: string | null) => (d ? new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : null);

export default async function TournamentsPage() {
  const tournaments = await getTournaments();
  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
      <h1 className="text-title font-semibold tracking-[-0.04em]">Tournaments</h1>
      {tournaments.length ? (
        <ul className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tournaments.map((t) => (
            <li key={t._id}>
              <Link href={`/tournaments/${t._id}`} className="group block overflow-hidden rounded-card border border-line bg-panel transition-colors hover:border-line2">
                <span className="relative block aspect-[16/9] bg-panel2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {t.header_image && <img {...wide(t.header_image, '(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw')} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />}
                  {t.status === 'live' && <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[13px] font-semibold text-live"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" /> Live</span>}
                </span>
                <span className="block p-4">
                  <span className="block text-lg font-semibold leading-snug tracking-[-0.01em]">{t.name}</span>
                  <span className="mt-1.5 block text-sm leading-6 text-muted">{[t.game, [when(t.start_date), when(t.end_date)].filter(Boolean).join(' – '), t.prize_pool ? `$${t.prize_pool.toLocaleString('en-US')}` : null].filter(Boolean).join(' · ')}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8"><Empty title="No tournaments yet" /></div>
      )}
    </main>
  );
}
