// What a shared link shows beside its picture: the title, the description and
// the site's name. The pictures themselves are the opengraph-image files.
import type { Metadata } from 'next';

export const SITE_URL = process.env.SITE_URL || 'https://watchparty.realtimeprod.com';
export const SITE_NAME = 'Watch Party';

/**
 * `shared`: the title in the preview, when it shouldn't just be the page's with the site's name after it.
 * `image`: for pages without an opengraph-image of their own (they don't get the site's once they set these).
 */
export function share(title: string, description: string, path: string, shared = `${title} | ${SITE_NAME}`, image?: string): Metadata {
  // Only when given: even an empty `images` would hide a page's own opengraph-image
  const images = image ? { images: [{ url: image, width: 1200, height: 630, alt: shared }] } : {};
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_US', url: path, title: shared, description, ...images },
    twitter: { card: 'summary_large_image', title: shared, description, ...images },
  };
}

/** The site's own picture (app/opengraph-image.tsx), for pages that share it */
export const SITE_IMAGE = '/opengraph-image';

/** Short enough for previews, ending at a word */
export function clip(s: string, n = 180) {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  return `${t.slice(0, t.lastIndexOf(' ', n - 1)).replace(/[,.;:]$/, '')}…`;
}
