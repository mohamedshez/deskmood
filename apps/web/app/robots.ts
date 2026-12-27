import type { MetadataRoute } from 'next';
import { BRAND } from '@deskmood/core';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${BRAND.site}/sitemap.xml` };
}
