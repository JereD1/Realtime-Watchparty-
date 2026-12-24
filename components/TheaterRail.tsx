// Theater mode's side rail, beside the main stream: the live score, what's
// next, the latest results and the tournament. Drawn on the server and handed
// to the stream grid, so the live updates refresh it like the rest of the page.
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Match, Tournament } from '@/lib/realtime';
import { Logo } from './bits';
import LocalTime from './LocalTime';
import { sized } from '@/lib/image-url';

const box = 'rounded-card border border-line bg-panel p-4';

function Head({ title, more, live }: { title: string; more?: { href: string; label: string }; live?: boolean }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" />}
      <h2 className={`text-[15px] font-semibold ${live ? 'text-live' : 'text-muted'}`}>{title}</h2>
      {more && <Link href={more.href} className="-my-2 ml-auto inline-flex min-h-[40px] items-center gap-1 text-[13px] font-medium text-dim hover:text-ink">{more.label} <ArrowRight className="h-3 w-3" /></Link>}
    </div>
  );
}

const meta = (m: Match) => [m.round, m.series_type?.toUpperCase().replace('BO', 'Bo')].filter(Boolean).join(', ');

function Score({ m }: { m: Match }) {
  const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
  const side = (t: Match['team1']) => (
    <span className="flex min-w-0 flex-col items-center gap-2 text-center">
      <Logo team={t} size={44} />
      <span className="w-full break-words text-sm font-semibold leading-tight">{t?.name ?? 'TBD'}</span>
    </span>
  );
  return (
    <Link href={`/matches/${m._id}`} className="block rounded-lg p-1 transition-colors hover:bg-panel2">
      <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {side(m.team1)}
        <span className="font-mono text-4xl font-bold tabular-nums text-accent [text-shadow:0_0_24px_rgb(var(--accent)/0.45)]">
          <span className={s1 < s2 ? 'text-accent/70 [text-shadow:none]' : ''}>{s1}</span>
          <span className="px-1 text-2xl text-dim [text-shadow:none]">–</span>
          <span className={s2 < s1 ? 'text-accent/70 [text-shadow:none]' : ''}>{s2}</span>
        </span>
        {side(m.team2)}
      </span>
      {meta(m) && <span className="mt-2 block text-center text-[13px] text-dim">{meta(m)}</span>}
    </Link>
  );
}

function Row({ m }: { m: Match }) {
  const done = m.status === 'completed';
  const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
  const team = (t: Match['team1'], lost: boolean) => (
    <span className={`flex min-w-0 items-center gap-2 ${lost ? 'text-muted' : ''}`}>
      <Logo team={t} size={20} />
      <span className="truncate">{t?.name ?? 'TBD'}</span>
    </span>
  );
  return (
    <Link href={`/matches/${m._id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-semibold transition-colors hover:bg-panel2">
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        {team(m.team1, done && s1 < s2)}
        {team(m.team2, done && s2 < s1)}
      </span>
      <span className="shrink-0 text-right text-[13px] font-medium text-dim">
        {done
          ? <span className="block font-mono text-sm font-semibold tabular-nums text-accent">{s1} – {s2}</span>
          : <span className="block text-ink">{m.match_date ? <LocalTime iso={m.match_date} style="full" /> : 'TBD'}</span>}
        <span className="block max-w-[9rem] truncate">{m.round}</span>
      </span>
    </Link>
  );
}

export default function TheaterRail({ live, next, recent, tournament }: { live: Match[]; next: Match[]; recent: Match[]; tournament?: Tournament }) {
  return (
    <div className="space-y-3">
      {live.length > 0 && (
        <section className={box} aria-label="Live now">
          <Head title="Live now" live />
          <div className="space-y-3">{live.map((m) => <Score key={m._id} m={m} />)}</div>
        </section>
      )}
      {next.length > 0 && (
        <section className={box} aria-label="Up next">
          <Head title="Up next" more={{ href: '/schedule', label: 'Schedule' }} />
          {next.map((m) => <Row key={m._id} m={m} />)}
        </section>
      )}
      {recent.length > 0 && (
        <section className={box} aria-label="Latest results">
          <Head title="Results" more={{ href: '/schedule?show=results', label: 'All' }} />
          {recent.map((m) => <Row key={m._id} m={m} />)}
        </section>
      )}
      {tournament && (
        <Link href={`/tournaments/${tournament._id}`} className={`${box} flex items-center gap-3 !p-3 transition-colors hover:border-line2`}>
          {tournament.header_image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={sized(tournament.header_image, 80)} alt="" className="h-12 w-20 shrink-0 rounded-md object-cover" loading="lazy" />
            : <span className="h-12 w-20 shrink-0 rounded-md bg-panel2" />}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold leading-snug">{tournament.name}</span>
            <span className="block text-[13px] capitalize text-muted">{tournament.status === 'live' ? <span className="text-live">Live</span> : tournament.status}</span>
          </span>
        </Link>
      )}
    </div>
  );
}
