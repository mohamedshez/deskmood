import type { Look } from './schema';

export const BUILT_IN_LOOKS: readonly Look[] = [
  { id: 'marshal', name: 'Marshal', mode: 'light', base: '#F04E23', stripes: ['#FFF1DC', '#6B1B2E', '#FFB59E'], pattern: 'sash', position: 0.62, scale: 1 },
  { id: 'night-mail', name: 'Night mail', mode: 'dark', base: '#101C3A', stripes: ['#F7C948', '#E4572E', '#F3EBDD'], pattern: 'hoops', position: 0.6, scale: 1 },
  { id: 'paddock', name: 'Paddock', mode: 'dark', base: '#0F4D3A', stripes: ['#F2E9D0', '#C8E06A', '#07291F'], pattern: 'pinstripe', position: 0.5, scale: 1 },
  { id: 'ferry', name: 'Ferry', mode: 'light', base: '#E9EFF1', stripes: ['#13304A', '#E23D3D', '#0B6E99'], pattern: 'split', position: 0.68, scale: 1 },
  { id: 'sherbet', name: 'Sherbet', mode: 'light', base: '#F9C6D3', stripes: ['#FF6F91', '#FFF5E1', '#5B3FA8'], pattern: 'chevron', position: 0.55, scale: 1 },
  { id: 'sodium', name: 'Sodium', mode: 'dark', base: '#1D1712', stripes: ['#FFA62B', '#FF6B1A', '#5E3A1C'], pattern: 'roundel', position: 0.7, scale: 1 },
  { id: 'glacier', name: 'Glacier', mode: 'light', base: '#C9E4EA', stripes: ['#16425B', '#FFFFFF', '#3A7CA5'], pattern: 'hoops', position: 0.35, scale: 1.2 },
  { id: 'tarmac', name: 'Tarmac', mode: 'dark', base: '#2C2F33', stripes: ['#E8E8E3', '#D7263D', '#8B9096'], pattern: 'sash', position: 0.4, scale: 0.85 },
];

export const DEFAULT_LOOK: Look = BUILT_IN_LOOKS[0]!;

export const allLooks = (custom: readonly Look[]): Look[] => [...BUILT_IN_LOOKS, ...custom];

/** Finds a look by id. Returns undefined when it was deleted, so callers must handle it. */
export const findLook = (id: string | null, custom: readonly Look[] = []): Look | undefined =>
  id === null ? undefined : allLooks(custom).find((l) => l.id === id);

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** Near-black or white, whichever reads better. Always at least 4.5:1. */
export const readableOn = (background: string): '#0B0D0E' | '#FFFFFF' =>
  contrast(background, '#0B0D0E') >= contrast(background, '#FFFFFF') ? '#0B0D0E' : '#FFFFFF';
