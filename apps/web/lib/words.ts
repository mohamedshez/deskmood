import { BRAND, DOWNLOADS, type DownloadId, type Pattern } from '@deskmood/core';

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

/** `guide` is the id of the folded steps on the Download page. `installNote` says what happens the first time. */
export const SYSTEMS: Record<DownloadId, { name: string; needs: string; guide: string; installNote: string }> = {
  'mac-arm64': {
    name: 'macOS',
    needs: `Macs with Apple silicon, ${DOWNLOADS['mac-arm64'].needs}`,
    guide: 'mac',
    installNote: 'Apple has not notarized this build. macOS may block it on first launch.',
  },
  'windows-x64': {
    name: 'Windows',
    needs: DOWNLOADS['windows-x64'].needs,
    guide: 'windows',
    installNote: 'Unsigned: Windows will ask you to confirm the first time.',
  },
  'linux-x64': {
    name: 'Ubuntu',
    needs: DOWNLOADS['linux-x64'].needs,
    guide: 'ubuntu',
    installNote: 'Unsigned: you install it with one command in a terminal.',
  },
};

export const ON_A_PHONE = `${BRAND.name} runs on Mac, Windows and Ubuntu computers. Versions for iPhone and Android are planned.`;

export const ON_AN_INTEL_MAC = `There is no version for Macs with Intel yet. ${BRAND.name} needs Apple silicon.`;

export const RELEASES_URL = `${BRAND.repoUrl}/releases`;
