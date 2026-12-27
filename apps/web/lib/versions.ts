import { BRAND } from '@deskmood/core';
import { version } from '../package.json';

const matching = (value: string | undefined, shape: RegExp) => (value && shape.test(value) ? value : null);

export const WEBSITE_VERSION: string = version;

/** The app version published on GitHub when this site was built, or null when there is none. */
export const APP_VERSION: string | null = matching(process.env.NEXT_PUBLIC_APP_VERSION, /^\d+\.\d+\.\d+$/);

/** Passed in by the website workflow: Vercel's own variable is missing when the build does not run on Vercel. */
export const COMMIT: string | null = matching(process.env.NEXT_PUBLIC_COMMIT, /^[0-9a-f]{7,40}$/)?.slice(0, 7) ?? null;

/** The file in that exact release, so the number shown is the file downloaded. */
export const installerLink = (file: string): string | null =>
  APP_VERSION && `${BRAND.repoUrl}/releases/download/v${APP_VERSION}/${file}`;
