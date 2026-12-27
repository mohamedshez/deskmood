'use client';

import { useSyncExternalStore } from 'react';
import type { Size } from './save-wallpaper';

const FALLBACK: Size = { width: 1920, height: 1200 };

let size = FALLBACK;

/** The screen's real pixels. Browser zoom changes both numbers in opposite directions, so it cancels out. */
function read(): Size {
  const width = Math.round(screen.width * devicePixelRatio);
  const height = Math.round(screen.height * devicePixelRatio);
  if (width !== size.width || height !== size.height) size = { width, height };
  return size;
}

function subscribe(changed: () => void) {
  addEventListener('resize', changed);
  return () => removeEventListener('resize', changed);
}

export const useScreenSize = (): Size => useSyncExternalStore(subscribe, read, () => FALLBACK);
