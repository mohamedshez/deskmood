'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_LOOK, findLook, type Look } from '@deskmood/core';
import { lookVariables } from '../lib/look-colours';

type LookContextValue = { look: Look; chooseLook: (id: string) => void };

const LookContext = createContext<LookContextValue | null>(null);

export function useLook(): LookContextValue {
  const value = useContext(LookContext);
  if (!value) throw new Error('useLook needs a LookProvider above it');
  return value;
}

/** Holds the look the whole site wears. It lasts until the page is closed: nothing is stored. */
export function LookProvider({ children }: { children: ReactNode }) {
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);

  const value = useMemo(
    () => ({
      look,
      chooseLook: (id: string) => {
        const next = findLook(id, []);
        if (!next) return;
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (still || !document.startViewTransition) setLook(next);
        else document.startViewTransition(() => flushSync(() => setLook(next)));
      },
    }),
    [look],
  );

  return (
    <LookContext value={value}>
      <meta name="theme-color" content={look.base} />
      <div className="wears-look flex min-h-svh flex-col" style={lookVariables(look)}>
        {children}
      </div>
    </LookContext>
  );
}
