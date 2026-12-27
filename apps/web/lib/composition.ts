import type { Look, Pattern } from '@deskmood/core';

export type Surface = 'wide' | 'strip';

/** `middle` is where the centre of the drawing sits: 0.5 is centred, higher is further down. */
type Placement = { position: number; middle?: number; width?: number };

/**
 * The wide surface has words at the left, so each pattern is moved to run to the right
 * of them. The strip is painted beside or below the words, never under them.
 */
const PLACEMENTS: Record<Surface, Record<Pattern, Placement>> = {
  wide: {
    sash: { position: 0.8 },
    hoops: { position: 1, width: 0.8 },
    chevron: { position: 0.88 },
    pinstripe: { position: 0.86 },
    split: { position: 0.86 },
    roundel: { position: 0.82, middle: 0.8, width: 0.64 },
  },
  strip: {
    sash: { position: 0.62 },
    hoops: { position: 0.62 },
    chevron: { position: 0.62 },
    pinstripe: { position: 0.5 },
    split: { position: 0.5 },
    roundel: { position: 0.72 },
  },
};

const SIZES: Record<Surface, { width: number; height: number }> = {
  wide: { width: 1600, height: 1000 },
  strip: { width: 800, height: 320 },
};

/** `drawnHeight` can exceed `height`. The extra is cropped, which is how the middle moves down. */
export function composeSurface(look: Look, surface: Surface) {
  const { width, height } = SIZES[surface];
  const { position, middle = 0.5, width: stripes = 1 } = PLACEMENTS[surface][look.pattern];
  return {
    look: { ...look, position, scale: look.scale * stripes },
    width,
    height,
    drawnHeight: Math.round(height * middle * 2),
  };
}
