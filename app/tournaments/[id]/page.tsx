import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Empty, Logo, MatchRow } from '@/components/bits';
import LocalTime from '@/components/LocalTime';
import BracketView from '@/components/BracketView';
import PrizeTable from '@/components/PrizeTable';
import TeamsGrid from '@/components/TeamsGrid';
import { getBrackets, getMaps, getMatches, getPlayers, getStats, getTables, getTeams, getTournament, order, type Team } from '@/lib/realtime';
import { leaders, standings, type Row } from '@/lib/tables';
import { participants } from '@/lib/participants';
import { money, placeShort, placesOf, total } from '@/lib/prize-rules';
import { getPrizes } from '@/lib/prizes';

export const revalidate = 30;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; sort?: string }> };
const TABS = [['matches', 'Matches'], ['teams', 'Teams'], ['groups', 'Groups'], ['bracket', 'Bracket'], ['stats', 'Stats'], ['prizes', 'Prizes']] as const;
type Tab = (typeof TABS)[number][0];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTournament((await params).id);
  return { title: t?.name ?? 'Tournament' };
}

function Table({ title, rows, teams }: { title: string; rows: Row[]; teams: Map<string, Team> }) {
  return (
    <section className="overflow-hidden rounded-card border border-line bg-panel">
      <h3 className="border-b border-line px-4 py-3 text-[15px] font-semibold">{title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-dim">
            <tr><th className="w-8 px-3 py-2 text-left font-medium">#</th><th className="px-2 py-2 text-left font-medium">Team</th><th className="px-2 py-2 text-right font-medium">P</th><th className="px-2 py-2 text-right font-medium">W</th><th className="px-2 py-2 text-right font-medium">L</th><th className="px-3 py-2 text-right font-medium">Maps</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const team = teams.get(r.team_id);
              return (
                <tr key={r.team_id} className="border-t border-line">
                  <td className="px-3 py-2.5 font-mono text-dim">{i + 1}</td>
                  <td className="px-2 py-2.5"><span className="flex items-center gap-2.5"><Logo team={team} size={22} /><span className="truncate font-medium">{team?.name ?? 'Team'}</span></span></td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{r.played}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{r.wins}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{r.losses}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted">{r.mapWins}–{r.mapLosses}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function TournamentPage({ params, searchParams }: Props) {
  const [{ id }, { tab: rawTab, sort }] = await Promise.all([params, searchParams]);
  const t = await getTournament(id);
  if (!t) notFound();
  const tab: Tab = (TABS.some(([k]) => k === rawTab) ? rawTab : 'matches') as Tab;

  const [allMatches, teamList, prizes] = await Promise.all([getMatches(), getTeams(), getPrizes(id)]);
  const matches = order(allMatches.filter((m) => m.tournament?._id === id && m.status !== 'cancelled'));
  const teams = new Map(teamList.map((x) => [x._id, x]));

  let body: React.ReactNode = null;
  if (tab === 'matches') {
    body = matches.length ? <div className="space-y-2">{matches.map((m) => <MatchRow key={m._id} m={m} />)}</div> : <Empty title="No matches yet" />;
  } else if (tab === 'teams') {
    const players = await getPlayers();
    const placed = placesOf(prizes);
    const roster = new Map<string, { id: string; name: string; photo?: string | null }[]>();
    for (const p of players) {
      const tid = String(p.team_id ?? p.team?._id ?? '');
      if (tid) roster.set(tid, [...(roster.get(tid) ?? []), { id: String(p._id), name: p.name, photo: p.headshot_url || p.avatar_url }]);
    }
    const cards = participants(t, allMatches).flatMap(({ team_id, group }) => {
      const team = teams.get(team_id);
      if (!team) return [];
      const place = placed.get(team_id);
      return [{ id: team_id, name: team.name, logo_url: team.logo_url, tag: place ? placeShort(place) : group ?? 'Qualified', placed: !!place, players: (roster.get(team_id) ?? []).sort((a, b) => a.name.localeCompare(b.name)) }];
    });
    // Prize places first, best first; then by group, then by name
    cards.sort((a, b) => (placed.get(a.id)?.from ?? 1e9) - (placed.get(b.id)?.from ?? 1e9) || (a.tag ?? '').localeCompare(b.tag ?? '') || a.name.localeCompare(b.name));
    body = cards.length ? <TeamsGrid teams={cards} /> : <Empty title="No teams yet" text="Teams show up here once they’re added to the tournament." />;
  } else if (tab === 'prizes') {
    body = prizes?.rows.length ? <PrizeTable prizes={prizes} teams={teams} /> : <Empty title="Prizes haven’t been announced yet" />;
  } else if (tab === 'groups') {
    const [tables, maps] = await Promise.all([getTables(id), getMaps({ tournament_id: id })]);
    const groups = t.group_stage?.groups?.filter((g) => g.teams?.length) ?? [];
    const league = t.league_stage?.teams?.length ? t.league_stage.teams : [];
    const official = tables.filter((x) => x.standings?.length);
    body = official.length ? (
      // Standings entered in Realtime
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        {official.map((x) => <Table key={x._id} title={x.stage || 'Standings'} teams={teams} rows={(x.standings ?? []).map((s) => ({ team_id: s.team_id, played: s.matches_played ?? 0, wins: s.wins ?? 0, losses: s.losses ?? 0, mapWins: s.map_wins ?? 0, mapLosses: s.map_losses ?? 0 }))} />)}
      </div>
    ) : groups.length || league.length ? (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        {groups.map((g) => <Table key={g.name} title={`Group ${g.name}`} teams={teams} rows={standings(g.teams, matches, maps)} />)}
        {league.length > 0 && <Table title="League" teams={teams} rows={standings(league, matches, maps)} />}
      </div>
    ) : <Empty title="No groups in this tournament" />;
  } else if (tab === 'bracket') {
    const brackets = await getBrackets(id);
    body = brackets.length ? <div className="space-y-10">{brackets.map((b) => <BracketView key={b._id} bracket={b} teams={teamList} matches={matches} />)}</div> : <Empty title="No bracket yet" />;
  } else {
    const [stats, players] = await Promise.all([getStats({ tournament_id: id }), getPlayers()]);
    const who = new Map(players.map((p) => [p._id, p]));
    const key = sort === 'kills' ? 'kills' : sort === 'maps' ? 'maps' : 'kd';
    const list = leaders(stats).sort((a, b) => b[key] - a[key] || b.kills - a.kills);
    const head = (k: string, label: string) => <th className="px-2 py-2 text-right font-medium"><Link href={`?tab=stats&sort=${k}`} className={key === k ? 'text-ink' : 'hover:text-ink'}>{label}</Link></th>;
    body = list.length ? (
      <div className="overflow-x-auto rounded-card border border-line bg-panel">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-dim">
            <tr><th className="w-8 px-3 py-2 text-left font-medium">#</th><th className="px-2 py-2 text-left font-medium">Player</th>{head('maps', 'Maps')}{head('kills', 'Kills')}<th className="px-2 py-2 text-right font-medium">Deaths</th>{head('kd', 'K/D')}<th className="px-3 py-2 text-right font-medium">MVPs</th></tr>
          </thead>
          <tbody>
            {list.map((l, i) => {
              const p = who.get(l.player_id), team = teams.get(l.team_id);
              return (
                <tr key={l.player_id} className="border-t border-line">
                  <td className="px-3 py-2.5 font-mono text-dim">{i + 1}</td>
                  <td className="px-2 py-2.5"><span className="flex items-center gap-2.5"><Logo team={team} size={20} /><span className="min-w-0"><span className="block truncate font-medium">{p?.name ?? 'Player'}</span><span className="block truncate text-[12px] text-dim">{team?.name}</span></span></span></td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{l.maps}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums">{l.kills}</td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-muted">{l.deaths}</td>
                  <td className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${l.kd >= 1 ? 'text-win' : 'text-muted'}`}>{l.kd.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-muted">{l.mvps}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    ) : <Empty title="No stats yet" text="Player stats appear once maps are played." />;
  }

  return (
    <main className="pb-10">
      <header className="relative overflow-hidden border-b border-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {t.header_image && <img src={t.header_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className="absolute inset-0 bg-gradient-to-t from-page via-page/70 to-page/30" />
        <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16">
          <p className="text-[13px] font-medium text-accent">{t.status === 'live' ? <span className="text-live">Live now</span> : <span className="capitalize">{t.status}</span>}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">{t.name}</h1>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {t.game && <span>{t.game}</span>}
            {t.start_date && <span><LocalTime iso={`${t.start_date.slice(0, 10)}T12:00:00Z`} style="day" />{t.end_date && t.end_date !== t.start_date ? <> – <LocalTime iso={`${t.end_date.slice(0, 10)}T12:00:00Z`} style="day" /></> : null}</span>}
            {prizes?.rows.length ? <Link href={`/tournaments/${id}?tab=prizes`} className="font-mono hover:text-ink">{money(total(prizes.rows), prizes.currency)}</Link> : t.prize_pool ? <span className="font-mono">${t.prize_pool.toLocaleString('en-US')}</span> : null}
          </p>
          <nav className="no-scrollbar mt-6 flex gap-1 overflow-x-auto" aria-label="Sections">
            {TABS.map(([k, label]) => (
              <Link key={k} href={`/tournaments/${id}${k === 'matches' ? '' : `?tab=${k}`}`} aria-current={tab === k ? 'page' : undefined}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${tab === k ? 'bg-panel2 text-ink' : 'text-muted hover:text-ink'}`}>{label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">{body}</div>
    </main>
  );
}
