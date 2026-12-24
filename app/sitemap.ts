// The pages worth finding in a search: the main ones, every tournament, and
// every match that was or will be played
import type { MetadataRoute } from 'next';
import { getMatches, getTournaments } from '@/lib/realtime';
import { SITE_URL } from '@/lib/share';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tournaments, matches] = await Promise.all([getTournaments().catch(() => []), getMatches().catch(() => [])]);
  return [
    ...['/', '/schedule', '/tournaments'].map((path) => ({ url: `${SITE_URL}${path === '/' ? '' : path}`, changeFrequency: 'daily' as const })),
    ...tournaments.map((t) => ({ url: `${SITE_URL}/tournaments/${t._id}`, changeFrequency: t.status === 'completed' ? ('monthly' as const) : ('daily' as const) })),
    ...matches.filter((m) => m.status !== 'cancelled').map((m) => ({ url: `${SITE_URL}/matches/${m._id}`, changeFrequency: m.status === 'completed' ? ('monthly' as const) : ('daily' as const) })),
  ];
}
