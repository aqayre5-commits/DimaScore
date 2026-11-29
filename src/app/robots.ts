import type { MetadataRoute } from 'next';
import { BASE_URL } from '@/lib/constants/site';

const baseUrl = BASE_URL;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // The localized style guide stays out of the sitemap and sends its own noindex.
      disallow: ['/admin/', '/api/'],
    },
    sitemap: `${baseUrl}/sitemap-index.xml`,
  };
}
