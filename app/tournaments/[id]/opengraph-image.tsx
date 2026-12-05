// The picture shown when a tournament's page is shared
import { ImageResponse } from 'next/og';
import { getTournament } from '@/lib/realtime';
import { Frame, OG_SIZE, OG_TYPE, TournamentCard, ogFonts } from '@/lib/og';

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = 'The tournament on Watch Party';
export const revalidate = 300;

const LABEL: Record<string, string> = { live: 'live', completed: 'Finished', upcoming: 'Upcoming' };

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [t, fonts] = await Promise.all([getTournament(id).catch(() => null), ogFonts()]);
  return new ImageResponse(
    (
      <Frame status={t?.status ? LABEL[t.status] ?? null : null}>
        <TournamentCard t={t ?? { _id: '', name: 'Tournament' }} tagline="Schedule, groups, bracket, stats and prizes" />
      </Frame>
    ),
    { ...size, fonts },
  );
}
