// What search engines may read, and where the list of pages is
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/share';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
