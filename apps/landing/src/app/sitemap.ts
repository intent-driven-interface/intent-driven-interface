import type { MetadataRoute } from 'next';
import { homepageUrl } from './site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: homepageUrl }];
}
