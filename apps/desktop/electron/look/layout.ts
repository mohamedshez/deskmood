import type { Display } from 'electron';
import type { Size } from './renderer';

type Screen = Pick<Display, 'id' | 'size' | 'scaleFactor' | 'bounds'>;
const MAX_SIDE = 8192;

export function bounded({ width, height }: Size): Size {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const physicalSize = ({ size, scaleFactor }: Pick<Screen, 'size' | 'scaleFactor'>): Size =>
  bounded({ width: size.width * scaleFactor, height: size.height * scaleFactor });

export const resolution = ({ width, height }: Size) => `${width}x${height}`;

export type Layout = { key: string; separate: boolean; span?: Size };

/** GNOME takes one shared image. Draw each monitor in its own clipped part of the virtual desktop. */
export function layout(displays: Screen[], shared: boolean): Layout {
  const ordered = [...displays].sort((a, b) => a.id - b.id);
  const key = JSON.stringify(ordered.map((d) => [d.id, physicalSize(d), ...(shared ? [d.bounds] : [])]));
  if (!shared || ordered.length < 2) return { key, separate: !shared };

  const left = Math.min(...ordered.map((d) => d.bounds.x));
  const top = Math.min(...ordered.map((d) => d.bounds.y));
  // A single coordinate scale keeps adjacent edges together on mixed-DPI desktops.
  const scale = Math.max(...ordered.map((d) => d.scaleFactor));
  const tiles = ordered.map(({ bounds: b }) => {
    const x = Math.round((b.x - left) * scale);
    const y = Math.round((b.y - top) * scale);
    return { x, y, width: Math.round((b.x + b.width - left) * scale) - x, height: Math.round((b.y + b.height - top) * scale) - y };
  });
  const width = Math.max(...tiles.map((t) => t.x + t.width));
  const height = Math.max(...tiles.map((t) => t.y + t.height));
  // Avoid very large allocations and overlapping drawings on mirrored screens.
  const overlap = tiles.some((a, i) => tiles.slice(i + 1).some((b) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height));
  if (overlap || width * height > MAX_SIDE ** 2 || Math.max(width, height) > 16384) return { key, separate: false };
  return { key, separate: false, span: { width, height, tiles } };
}
