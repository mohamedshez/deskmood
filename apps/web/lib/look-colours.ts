import { contrast, readableOn, type Look } from '@deskmood/core';

/** The grey panels of `globals.css`. The page itself is lighter in light mode and darker in dark, so accents stand out there too. */
export const PAPER = { light: '#F5F5F6', dark: '#17191B' } as const;

/** The studio's cards in dark mode, `--fill` in `globals.css`: the lightest surface an accent lies on there. */
export const DARK_CARD = '#26282B';

const chroma = (hex: string) => {
  const parts = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...parts) - Math.min(...parts);
};

/** The liveliest colour of a look that still stands out from the page: at least 3:1. */
export function accentFor(look: Look, paper: string): string {
  const usable = [look.base, ...look.stripes].filter((c) => contrast(c, paper) >= 3);
  return usable.sort((a, b) => chroma(b) - chroma(a))[0] ?? readableOn(paper);
}

/** The same colour with just enough white in it to stand out at 3:1. */
function lightened(colour: string, behind: string): string {
  const parts = [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16));
  for (let white = 0; white < 1; white += 0.02) {
    const mixed = parts.map((part) => Math.round(part + (255 - part) * white).toString(16).padStart(2, '0'));
    const result = `#${mixed.join('')}`;
    if (contrast(result, behind) >= 3) return result;
  }
  return '#ffffff';
}

export function lookVariables(look: Look): Record<`--${string}`, string> {
  const light = accentFor(look, PAPER.light);
  const dark = lightened(accentFor(look, PAPER.dark), DARK_CARD);
  return {
    '--paint': look.base,
    '--on-paint': readableOn(look.base),
    '--accent-light': light,
    '--on-accent-light': readableOn(light),
    '--accent-dark': dark,
    '--on-accent-dark': readableOn(dark),
  };
}
