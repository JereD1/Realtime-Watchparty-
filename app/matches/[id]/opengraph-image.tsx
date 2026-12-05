// The picture shown when a match's page is shared: the teams and the score,
// or when it starts
import { ImageResponse } from 'next/og';
import { getMatches } from '@/lib/realtime';
import { Frame, MatchCard, OG_SIZE, OG_TYPE, TournamentCard, ogFonts } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'The match on Watch Party';
export const revalidate = 60;

const LABEL: Record<string, string> = { live: 'live', completed: 'Final', upcoming: 'Upcoming' };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [matches, fonts] = await Promise.all([getMatches().catch(() => []), ogFonts()]);
  const m = matches.find((x) => x._id === id);
  return new ImageResponse(
    (
      <Frame status={m ? LABEL[m.status] ?? null : null}>
        {m ? <MatchCard m={m} tournament={m.tournament?.name} /> : <TournamentCard t={{ _id: '', name: 'Match' }} />}
      </Frame>
    ),
    { ...size, fonts },
  );
}
