import { describe, expect, it } from 'vitest';
import { BUILT_IN_LOOKS, lookSchema } from '@deskmood/core';
import { composeSurface } from './composition';

describe('composeSurface', () => {
  it.each(BUILT_IN_LOOKS)('moves the stripes of $name but keeps its colours and pattern', (look) => {
    for (const surface of ['wide', 'strip'] as const) {
      const composed = composeSurface(look, surface);
      expect(composed.look).toMatchObject({ base: look.base, stripes: look.stripes, pattern: look.pattern });
      expect(lookSchema.safeParse(composed.look).success).toBe(true);
      expect(composed.drawnHeight).toBeGreaterThanOrEqual(composed.height);
    }
  });
});
