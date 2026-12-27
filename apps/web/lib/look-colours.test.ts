import { describe, expect, it } from 'vitest';
import { BUILT_IN_LOOKS, contrast } from '@deskmood/core';
import { accentFor, DARK_CARD, lookVariables, PAPER } from './look-colours';

describe.each(BUILT_IN_LOOKS)('$name', (look) => {
  it('has an accent that can be seen on light and dark pages', () => {
    for (const paper of Object.values(PAPER)) {
      expect(contrast(accentFor(look, paper), paper)).toBeGreaterThanOrEqual(3);
    }
  });

  it('has a dark accent that can be seen on the cards of the studio', () => {
    expect(contrast(lookVariables(look)['--accent-dark'] ?? '', DARK_CARD)).toBeGreaterThanOrEqual(3);
  });

  it('has readable words on its paint and on its accents', () => {
    const v = lookVariables(look);
    for (const [words, behind] of [
      ['--on-paint', '--paint'],
      ['--on-accent-light', '--accent-light'],
      ['--on-accent-dark', '--accent-dark'],
    ] as const) {
      expect(contrast(v[words] ?? '', v[behind] ?? '')).toBeGreaterThanOrEqual(4.5);
    }
  });
});
