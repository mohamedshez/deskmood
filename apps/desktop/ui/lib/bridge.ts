import type { DeskmoodApi } from '@deskmood/core';

/** The app's bridge, or in development a stand-in so the pages can be worked on in a browser. */
export async function findApi(): Promise<DeskmoodApi | null> {
  if (window.deskmood) return window.deskmood;
  if (process.env.NODE_ENV === 'development') {
    const { createPreviewApi } = await import('./preview-api');
    return createPreviewApi(new URLSearchParams(window.location.search));
  }
  return null;
}
