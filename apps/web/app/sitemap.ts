import type { MetadataRoute } from 'next';
import { BRAND } from '@deskmood/core';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/download/', '/privacy/'].map((path) => ({ url: `${BRAND.site}${path}` }));
}
