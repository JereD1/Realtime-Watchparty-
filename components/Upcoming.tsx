'use client';
// Upcoming matches by day, as cards across each day: a countdown (or the start
// time), the round and series, and both teams. Days and times are the viewer's
// own; the server can't know their time zone, so it draws UTC first.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Match } from '@/lib/realtime';
import { Empty, Logo } from './bits';

const SAVED = 'wp-countdown';

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="group inline-flex items-center min-h-[44px] gap-2 rounded-md text-[15px] text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line2'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] ${on ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {label}
    </button>
  );
}

/** "1d 11h 21m", "3h 05m", "21m" */
function countdown(ms: number): string {
  if (ms <= 60_000) return 'Soon';
  const mins = Math.floor(ms / 60_000), d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  if (d) return `${d}d ${h}h ${m}m`;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m`;
}

const dayKey = (date: Date, tz: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

type Props = {
  matches: Match[];
  /** Server time, so the first countdown matches */
  now: number;
  /** Only the first few days (the watch page) */
  days?: number;
  title?: string;
  /** A link at the top right, like "Full schedule" */
  more?: { href: string; label: string };
  showTournament?: boolean;
  empty?: { title: string; text?: string };
};

export default function Upcoming({ matches, now: serverNow, days, title, more, showTournament, empty }: Props) {
  const [tz, setTz] = useState('UTC');
  const [local, setLocal] = useState(false);
  const [now, setNow] = useState(serverNow);
  const [timer, setTimer] = useState(true);

  useEffect(() => {
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    setLocal(true);
    setNow(Date.now());
    try { setTimer(localStorage.getItem(SAVED) !== '0'); } catch { /* private mode */ }
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const toggle = (v: boolean) => {
    setTimer(v);
    try { localStorage.setItem(SAVED, v ? '1' : '0'); } catch { /* private mode */ }
  };

  // Live first, then each day in order, then matches without a date
  const live = matches.filter((m) => m.status === 'live');
  const byDay = new Map<string, Match[]>();
  const undated: Match[] = [];
  for (const m of matches) {
    if (m.status === 'live') continue;
    const t = m.match_date ? new Date(m.match_date) : null;
    if (!t || Number.isNaN(t.getTime())) { undated.push(m); continue; }
    const k = dayKey(t, tz);
    byDay.set(k, [...(byDay.get(k) ?? []), m]);
  }
  const today = dayKey(new Date(now), tz), tomorrow = dayKey(new Date(now + 86_400_000), tz);
  let groups: { key: string; name: string; date?: string; list: Match[] }[] = [...byDay.entries()].map(([k, list]) => {
    const noon = new Date(`${k}T12:00:00Z`);
    const date = noon.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    const name = k === today ? 'Today' : k === tomorrow ? 'Tomorrow' : noon.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    return { key: k, name, date, list };
  });
  if (days) groups = groups.slice(0, days);
  if (live.length) groups.unshift({ key: 'live', name: 'Live now', list: live });
  if (!days && undated.length) groups.push({ key: 'tbd', name: 'Date to be confirmed', list: undated });

  const time = (iso: string) => new Date(iso).toLocaleTimeString(local ? undefined : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: tz }) + (local ? '' : ' UTC');
  const tournaments = new Set(matches.map((m) => m.tournament?._id)).size;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <div className="flex flex-wrap items-center gap-x-5">
          {title && <h2 className="text-section font-semibold tracking-[-0.03em]">{title}</h2>}
          {matches.length > 0 && <Switch on={timer} onChange={toggle} label="Show countdown" />}
        </div>
        {more && <Link href={more.href} className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-muted hover:text-ink">{more.label} <ArrowRight className="h-3.5 w-3.5" /></Link>}
      </div>

      {!groups.length ? <Empty title={empty?.title ?? 'Nothing scheduled'} text={empty?.text} /> : (
        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g.key} className={`overflow-hidden rounded-card border bg-panel ${g.key === 'live' ? 'border-live/40' : 'border-line'}`}>
              <h3 className="flex items-baseline gap-2 border-b border-line px-4 py-3">
                <span className={`text-base font-semibold ${g.key === 'live' ? 'text-live' : ''}`}>{g.name}</span>
                {g.date && <span className="text-sm text-dim" suppressHydrationWarning>{g.date}</span>}
              </h3>
              <div className="no-scrollbar flex snap-x scroll-px-3 gap-2.5 overflow-x-auto p-3 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(250px,1fr))] sm:overflow-visible">
                {g.list.map((m) => {
                  const isLive = m.status === 'live';
                  const at = m.match_date ? Date.parse(m.match_date) : NaN;
                  const label = [m.round, m.series_type?.toUpperCase().replace('BO', 'Bo')].filter(Boolean).join(' - ');
                  const pill = isLive
                    ? <span className="inline-flex items-center gap-1.5 rounded bg-live/15 px-2 py-0.5 text-[13px] font-semibold text-live"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-live" />Live</span>
                    : Number.isNaN(at)
                      ? <span className="rounded bg-page/60 px-2 py-0.5 text-[13px] font-semibold text-muted ring-1 ring-inset ring-line2">TBD</span>
                      : <span className="rounded bg-page/60 px-2 py-0.5 font-mono text-[13px] font-semibold tabular-nums ring-1 ring-inset ring-line2" suppressHydrationWarning>{timer ? countdown(at - now) : time(m.match_date!)}</span>;
                  const team = (t: Match['team1'], score: number | undefined, other: number | undefined) => (
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Logo team={t} size={22} />
                      <span className="min-w-0 flex-1 break-words text-[15px] font-semibold leading-tight">{t?.name ?? 'TBD'}</span>
                      {isLive && <span className={`font-mono text-base font-semibold tabular-nums ${(score ?? 0) < (other ?? 0) ? 'text-accent/70' : 'text-accent'}`}>{score ?? 0}</span>}
                    </span>
                  );
                  return (
                    <Link key={m._id} href={`/matches/${m._id}`}
                      className="flex w-[78%] max-w-[270px] shrink-0 snap-start flex-col gap-2.5 rounded-lg bg-panel2 p-3.5 transition-colors hover:bg-line sm:w-auto sm:max-w-none">
                      <span className="mb-1 flex items-center justify-between gap-2">
                        {pill}
                        <span className="min-w-0 text-right text-[13px] leading-tight text-muted">{label}</span>
                      </span>
                      {team(m.team1, m.series_score_team1, m.series_score_team2)}
                      {team(m.team2, m.series_score_team2, m.series_score_team1)}
                      {showTournament && tournaments > 1 && <span className="text-[13px] leading-tight text-dim">{m.tournament?.name}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
