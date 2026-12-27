import { contrast, readableOn, type Look } from '@deskmood/core';

export const PAPER = { light: '#FBFBF9', dark: '#17191B' } as const;

const chroma = (hex: string) => {
  const parts = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...parts) - Math.min(...parts);
};

/** The liveliest colour of a look that still stands out from the page: at least 3:1. */
export function accentFor(look: Look, paper: string): string {
  const usable = [look.base, ...look.stripes].filter((c) => contrast(c, paper) >= 3);
  return usable.sort((a, b) => chroma(b) - chroma(a))[0] ?? readableOn(paper);
}

export function lookVariables(look: Look): Record<`--${string}`, string> {
  const light = accentFor(look, PAPER.light);
  const dark = accentFor(look, PAPER.dark);
  return {
    '--paint': look.base,
    '--on-paint': readableOn(look.base),
    '--accent-light': light,
    '--on-accent-light': readableOn(light),
    '--accent-dark': dark,
    '--on-accent-dark': readableOn(dark),
  };
}
