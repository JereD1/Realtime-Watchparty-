// The picture shown when the site (or a page without its own) is shared: the
// live match if there is one, else the tournament being played
import { ImageResponse } from 'next/og';
import { getMatches, getTournaments, order } from '@/lib/realtime';
import { Frame, MatchCard, OG_SIZE, OG_TYPE, TournamentCard, ogFonts } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'Watch Party: live streams, schedule, brackets and stats';
export const revalidate = 60;

export default async function Image() {
  const [matches, tournaments, fonts] = await Promise.all([getMatches().catch(() => []), getTournaments().catch(() => []), ogFonts()]);
  const live = order(matches.filter((m) => m.status === 'live'));
  const m = live[0];
  const t = tournaments.find((x) => x._id === m?.tournament?._id) ?? tournaments.find((x) => x.status === 'live') ?? tournaments[0];
  const more = live.length > 1 ? `+${live.length - 1} more live` : null;
  return new ImageResponse(
    (
      <Frame status={m || t?.status === 'live' ? 'live' : null}>
        {m ? <MatchCard m={m} tournament={t?.name} more={more} />
          : t ? <TournamentCard t={t} tagline="Live streams, schedule, brackets and stats" />
          : <TournamentCard t={{ _id: '', name: 'Watch the streams together' }} tagline="Live streams, schedule, brackets and stats" />}
      </Frame>
    ),
    { ...size, fonts },
  );
}
