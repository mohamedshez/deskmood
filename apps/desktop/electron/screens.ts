import { screen, type Display } from 'electron';
import type { Size } from './look/renderer';

const MAX_SIDE = 8192;

export const physicalSize = ({ size, scaleFactor }: Pick<Display, 'size' | 'scaleFactor'>): Size => {
  const width = Math.round(size.width * scaleFactor);
  const height = Math.round(size.height * scaleFactor);
  const shrink = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.round(width * shrink), height: Math.round(height * shrink) };
};

/** One drawing serves every screen, so it is made for the one with the most pixels. */
export function largestScreen(): Size {
  const [largest] = screen
    .getAllDisplays()
    .map(physicalSize)
    .sort((a, b) => b.width * b.height - a.width * a.height);
  return largest ?? { width: 1920, height: 1080 };
}
