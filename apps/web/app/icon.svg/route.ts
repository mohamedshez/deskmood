import { DEFAULT_LOOK } from '@deskmood/core';
import { lookSvg } from '../../lib/svg-painter';

export const dynamic = 'force-static';

export const GET = () =>
  new Response(lookSvg({ ...DEFAULT_LOOK, position: 0.5, scale: 1.25 }, 64), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
