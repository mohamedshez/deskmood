import { contrast, readableOn, type Look } from '@deskmood/core';

/** The surface an accent stands out on least, in each theme: --panel in globals.css. */
const SURFACE = {
  light: { panel: '#E9EBE7', ink: '#16191B' },
  dark: { panel: '#272B2E', ink: '#F1F2EF' },
} as const;

/** How far a colour is from grey, 0 to 255. */
const colourfulness = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return Math.max(...parts) - Math.min(...parts);
};

/** Picks the look colour that stands out on the interface, at 3:1 or better. Falls back to ink. */
export function accentFor(look: Look | null, theme: 'light' | 'dark'): string {
  const { panel, ink } = SURFACE[theme];
  const usable = [look?.base, ...(look?.stripes ?? [])]
    .filter((c) => c !== undefined)
    .filter((c) => contrast(c, panel) >= 3 && colourfulness(c) > 24);
  if (look && usable[0] === look.base) return look.base;
  return usable.sort((a, b) => colourfulness(b) - colourfulness(a))[0] ?? ink;
}

/** Custom properties for the page root. */
export function accentStyle(look: Look | null): Record<`--${string}`, string> {
  const light = accentFor(look, 'light');
  const dark = accentFor(look, 'dark');
  return {
    '--accent': `light-dark(${light}, ${dark})`,
    '--accent-ink': `light-dark(${readableOn(light)}, ${readableOn(dark)})`,
  };
}
