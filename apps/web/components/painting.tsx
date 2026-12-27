import { useMemo } from 'react';
import type { Look } from '@deskmood/core';
import { lookShapes } from '../lib/svg-painter';

type Props = {
  look: Look;
  width: number;
  height: number;
  /** Draws on a taller surface and shows only the top `height` of it. */
  drawnHeight?: number;
  /** How the drawing fills its box, as in SVG's preserveAspectRatio. */
  fit?: string;
  className?: string;
};

/** A look, painted by the same drawing code as the real wallpaper. Always decorative. */
export function Painting({ look, width, height, drawnHeight = height, fit = 'xMidYMid slice', className }: Props) {
  const shapes = useMemo(() => lookShapes(look, width, drawnHeight), [look, width, drawnHeight]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio={fit} aria-hidden="true" className={className}>
      {shapes.map((shape, index) => (
        <path key={index} {...shape} />
      ))}
    </svg>
  );
}
