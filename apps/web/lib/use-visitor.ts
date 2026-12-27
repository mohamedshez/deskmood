'use client';

import { useSyncExternalStore } from 'react';
import { systemFrom, type Visitor } from './visitor-system';

type ClientHints = { getHighEntropyValues?: (names: string[]) => Promise<{ architecture?: string }> };

let visitor: Visitor | null = null;
let asked = false;

const read = () =>
  (visitor ??= { system: systemFrom(navigator.userAgent, navigator.maxTouchPoints), intel: false });

/** Only Chromium says whether a Mac has an Intel processor. Elsewhere the page only names the Macs the app runs on. */
function subscribe(changed: () => void) {
  const hints = (navigator as Navigator & { userAgentData?: ClientHints }).userAgentData;
  if (!asked && read().system === 'mac' && hints?.getHighEntropyValues) {
    asked = true;
    hints.getHighEntropyValues(['architecture']).then(
      ({ architecture }) => {
        if (architecture !== 'x86') return;
        visitor = { system: 'mac', intel: true };
        changed();
      },
      () => undefined,
    );
  }
  return () => undefined;
}

/** null until the page has started, so the first paint is the same for everyone. */
export const useVisitor = (): Visitor | null => useSyncExternalStore(subscribe, read, () => null);
