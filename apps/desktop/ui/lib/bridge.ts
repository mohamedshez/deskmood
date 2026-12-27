import type { LiveryApi } from '@livery/core';

/** The app's bridge, or in development a stand-in so the pages can be worked on in a browser. */
export async function findApi(): Promise<LiveryApi | null> {
  if (window.livery) return window.livery;
  if (process.env.NODE_ENV === 'development') {
    const { createPreviewApi } = await import('./preview-api');
    return createPreviewApi(new URLSearchParams(window.location.search));
  }
  return null;
}
