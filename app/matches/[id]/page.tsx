import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Empty, Logo, Status } from '@/components/bits';
import LocalTime from '@/components/LocalTime';
import { getMaps, getMatches, getPlayers, getStats, type Match } from '@/lib/realtime';
import { share } from '@/lib/share';
import { meta } from '@/lib/og';

export const revalidate = 30;

type Props = { params: Promise<{ id: string }> };

async function find(id: string): Promise<Match | null> {
  return (await getMatches()).find((m) => m._id === id) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await find((await params).id);
  if (!m) return { title: 'Match' };
  const a = m.team1?.name ?? 'TBD', b = m.team2?.name ?? 'TBD';
  const s1 = m.series_score_team1 ?? 0, s2 = m.series_score_team2 ?? 0;
  const where = [meta(m), m.tournament?.name].filter(Boolean).join(' at ');
  const at = m.match_date ? new Date(m.match_date) : null;
  const time = at && !Number.isNaN(+at) ? `${at.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}, ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC` : null;
  const now = m.status === 'live' ? `Live now: ${a} ${s1}–${s2} ${b}.`
    : m.status === 'completed' ? (s1 === s2 ? `${a} ${s1}–${s2} ${b}.` : `${s1 > s2 ? a : b} beat ${s1 > s2 ? b : a} ${Math.max(s1, s2)}–${Math.min(s1, s2)}.`)
    : `${a} vs ${b}${time ? `, ${time}` : ''}.`;
  return share(`${a} vs ${b}`, `${now}${where ? ` ${where}.` : ''} Scores, maps and player stats on Watch Party.`, `/matches/${m._id}`);
}

export default async function MatchPage({ params }: Props) {
  const m = await find((await params).id);
  if (!m) notFound();
  const [maps, players] = await Promise.all([getMaps({ match_id: m._id }), getPlayers()]);
  const ordered = [...maps].sort((a, b) => a.map_number - b.map_number);
  const stats = await Promise.all(ordered.map((mm) => getStats({ match_map_id: mm._id })));
  const who = new Map(players.map((p) => [p._id, p]));
  const played = m.status === 'live' || m.status === 'completed';

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 sm:pt-10">
      <Link href={`/tournaments/${m.tournament?._id}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] text-muted hover:text-ink"><ArrowLeft className="h-4 w-4 shrink-0" /> {m.tournament?.name}</Link>

      <section className="mt-3 rounded-card border border-line bg-panel px-4 py-6 sm:p-8">
        <h1 className="sr-only">{m.team1?.name ?? 'TBD'} vs {m.team2?.name ?? 'TBD'}</h1>
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-muted">
          {[m.round, m.series_type?.toUpperCase()].filter(Boolean).join(' · ')}
          {m.match_date && <LocalTime iso={m.match_date} />}
          <Status status={m.status} />
        </p>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
          {[m.team1, null, m.team2].map((team, i) =>
            team ? (
              <div key={i} className="flex flex-col items-center gap-2 text-center">
                <Logo team={team} size={64} />
                <span className="w-full break-words text-base font-semibold leading-tight sm:text-xl">{team.name}</span>
              </div>
            ) : (
              <div key={i} className="font-mono text-4xl font-semibold tabular-nums text-accent sm:text-5xl">
                {played ? <><span className={(m.series_score_team1 ?? 0) < (m.series_score_team2 ?? 0) ? 'text-accent/70' : ''}>{m.series_score_team1 ?? 0}</span><span className="px-2 text-dim">–</span><span className={(m.series_score_team2 ?? 0) < (m.series_score_team1 ?? 0) ? 'text-accent/70' : ''}>{m.series_score_team2 ?? 0}</span></> : <span className="text-2xl text-dim">vs</span>}
              </div>
            ),
          )}
        </div>
      </section>

      <div className="mt-6 space-y-4">
        {!ordered.length ? <Empty title={played ? 'No maps entered yet' : 'This match hasn’t started'} /> : ordered.map((mm, i) => {
          const rows = stats[i];
          const winner = mm.winning_team_id === m.team1._id ? m.team1 : mm.winning_team_id === m.team2._id ? m.team2 : null;
          return (
            <section key={mm._id} className="overflow-hidden rounded-card border border-line bg-panel">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                <h2 className="text-base font-semibold">Map {mm.map_number}{mm.map_name ? ` · ${mm.map_name}` : ''}{mm.game_mode ? <span className="font-normal text-muted"> · {mm.game_mode}</span> : null}</h2>
                <p className="font-mono text-[15px] tabular-nums text-accent">{mm.team1_score ?? 0} – {mm.team2_score ?? 0}{winner && <span className="ml-2 font-sans text-muted">{winner.name} won</span>}</p>
              </header>
              {rows.length ? (
                <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
                  {[m.team1, m.team2].map((team) => {
                    const mine = rows.filter((s) => s.team_id === team._id).sort((a, b) => (b.kills ?? 0) - (a.kills ?? 0));
                    return (
                      <div key={team._id} className="overflow-x-auto border-line lg:first:border-r">
                        <table className="w-full min-w-[320px] table-fixed text-[15px]">
                          <thead className="text-[13px] text-muted">
                            <tr><th className="px-4 py-2 text-left font-medium"><span className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Logo team={team} size={18} />{team.name}</span></th><th className="w-11 px-2 py-2 text-right font-medium">K</th><th className="w-11 px-2 py-2 text-right font-medium">D</th><th className="w-11 px-2 py-2 text-right font-medium">A</th><th className="w-16 px-4 py-2 text-right font-medium">K/D</th></tr>
                          </thead>
                          <tbody>
                            {mine.map((s) => (
                              <tr key={s._id} className="border-t border-line">
                                <td className="break-words px-4 py-2.5"><span className="font-medium">{who.get(s.player_id)?.name ?? 'Player'}</span>{s.mvp && <span className="ml-2 rounded bg-accent/20 px-1.5 py-0.5 text-[13px] font-semibold text-accent">MVP</span>}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums">{s.kills ?? 0}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums text-muted">{s.deaths ?? 0}</td>
                                <td className="px-2 py-2 text-right font-mono tabular-nums text-muted">{s.assists ?? 0}</td>
                                <td className="px-4 py-2 text-right font-mono tabular-nums">{((s.kills ?? 0) / Math.max(1, s.deaths ?? 0)).toFixed(2)}</td>
                              </tr>
                            ))}
                            {!mine.length && <tr><td colSpan={5} className="px-4 py-3 text-sm text-muted">No stats entered</td></tr>}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              ) : <p className="px-4 py-3 text-sm text-muted">No player stats for this map yet.</p>}
            </section>
          );
        })}
      </div>
    </main>
  );
}
