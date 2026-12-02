import type { MetadataRoute } from 'next';
import { homepageUrl } from './site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('/sitemap.xml', homepageUrl).href,
  };
}
