import type { Metadata } from 'next';
import { getMatches, getTeams, getTournament, getTournaments } from '@/lib/realtime';
import { participants } from '@/lib/participants';
import { loadPrizes } from '@/lib/prizes';
import { storage } from '@/lib/streams';
import PrizesAdmin from './PrizesAdmin';

export const metadata: Metadata = { title: 'Prizes · Admin', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ t?: string }> };

export default async function PrizesPage({ searchParams }: Props) {
  const [{ t: asked }, tournaments] = await Promise.all([searchParams, getTournaments()]);
  // The one asked for, or the live one, or the first
  const tid = tournaments.some((x) => x._id === asked) ? asked! : (tournaments.find((x) => x.status === 'live') ?? tournaments[0])?._id ?? '';
  const [tournament, matches, teams, prizes] = tid
    ? await Promise.all([getTournament(tid), getMatches(), getTeams(), loadPrizes(tid).catch(() => null)])
    : [null, [], [], null];
  const inIt = tournament ? participants(tournament, matches) : [];
  const group = new Map(inIt.map((p) => [p.team_id, p.group]));

  return (
    <PrizesAdmin
      key={tid}
      tournaments={tournaments.map((x) => ({ id: x._id, name: x.name }))}
      tournamentId={tid}
      teams={teams.map((x) => ({ id: x._id, name: x.name, logo_url: x.logo_url ?? null, in: group.has(x._id), group: group.get(x._id) ?? null }))}
      initial={prizes}
      storage={storage}
    />
  );
}
