import { BRAND, type Pattern } from '@deskmood/core';

export const DESCRIPTION = `${BRAND.name} gives your computer a wallpaper, desktop widgets and sounds that belong together. Free, for Mac, Windows and Ubuntu. No account.`;

/** The same names the app uses. */
export const PATTERN_NAMES: Record<Pattern, string> = {
  sash: 'Sash',
  hoops: 'Hoops',
  chevron: 'Chevron',
  pinstripe: 'Pinstripe',
  split: 'Waterline',
  roundel: 'Roundel',
};

export const PATTERN_ORDER = Object.keys(PATTERN_NAMES) as Pattern[];
