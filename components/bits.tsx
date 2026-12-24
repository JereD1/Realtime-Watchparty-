// Small pieces the pages share: team logos, match rows, local times.
import Link from 'next/link';
import type { Match, MatchTeam } from '@/lib/realtime';
import LocalTime from './LocalTime';
import { sized } from '@/lib/image-url';

export function Logo({ team, size = 28 }: { team?: { name?: string; logo_url?: string | null } | null; size?: number }) {
  const name = team?.name ?? '?';
  return team?.logo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={sized(team.logo_url, size)} alt="" width={size} height={size} loading="lazy" className="shrink-0 rounded-md object-contain" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-md bg-panel2 text-[13px] font-bold text-muted" style={{ width: size, height: size }}>{name.charAt(0).toUpperCase()}</span>
  );
}

export function Status({ status }: { status: string }) {
  if (status === 'live') return <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-live"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" /> Live</span>;
  if (status === 'completed') return <span className="text-[13px] font-medium text-dim">Final</span>;
  if (status === 'cancelled') return <span className="text-[13px] font-medium text-dim">Cancelled</span>;
  return null;
}

const Side = ({ team, score, won, right }: { team: MatchTeam; score: number | null; won: boolean; right?: boolean }) => (
  <span className={`flex min-w-0 flex-1 items-center gap-2.5 ${right ? 'flex-row-reverse text-right' : ''}`}>
    <Logo team={team} />
    <span className={`min-w-0 break-words text-[15px] font-semibold leading-tight ${won ? 'text-ink' : score !== null ? 'text-muted' : 'text-ink'}`}>{team?.name ?? 'TBD'}</span>
  </span>
);

/** One match on a line: both teams, the score or the time */
/** `timeOnly`: the list is already split into days, so the time is enough */
export function MatchRow({ m, showTournament, timeOnly }: { m: Match; showTournament?: boolean; timeOnly?: boolean }) {
  const played = m.status === 'live' || m.status === 'completed';
  const s1 = played ? m.series_score_team1 ?? 0 : null, s2 = played ? m.series_score_team2 ?? 0 : null;
  const won1 = m.status === 'completed' && (s1 ?? 0) > (s2 ?? 0), won2 = m.status === 'completed' && (s2 ?? 0) > (s1 ?? 0);
  return (
    <Link href={`/matches/${m._id}`} className={`group block rounded-card border bg-panel px-4 py-3.5 transition-colors hover:border-line2 ${m.status === 'live' ? 'border-live/40' : 'border-line'}`}>
      <span className="mb-2.5 flex items-start justify-between gap-3 text-[13px] leading-5 text-dim">
        <span className="min-w-0">{[showTournament ? m.tournament?.name : null, m.round, m.series_type?.toUpperCase()].filter(Boolean).join(' · ')}</span>
        <Status status={m.status} />
      </span>
      <span className="flex items-center gap-3">
        <Side team={m.team1} score={s1} won={won1} />
        <span className="shrink-0 text-center">
          {played ? (
            <span className="font-mono text-xl font-semibold tabular-nums text-accent"><span className={won2 ? 'text-accent/70' : ''}>{s1}</span><span className="px-1.5 text-dim">–</span><span className={won1 ? 'text-accent/70' : ''}>{s2}</span></span>
          ) : (
            <span className="block text-[15px] font-medium text-muted">{m.match_date ? <LocalTime iso={m.match_date} style={timeOnly ? 'time' : 'full'} /> : 'TBD'}</span>
          )}
        </span>
        <Side team={m.team2} score={s2} won={won2} right />
      </span>
    </Link>
  );
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-card border border-line bg-panel px-4 py-10 text-center sm:py-12">
      <p className="text-base font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-[56ch] text-[15px] leading-6 text-muted">{text}</p>}
    </div>
  );
}

export function Unreachable() {
  return <Empty title="The schedule couldn’t be loaded" text="Realtime didn’t answer. Try again in a moment." />;
}
