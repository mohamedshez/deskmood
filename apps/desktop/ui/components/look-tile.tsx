'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import type { Look } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../lib/app';
import { ErrorText } from './controls';
import { LookCanvas, screenShape } from './look-canvas';

/** A painted preview that applies its look when pressed. */
export function LookTile({ look, children }: { look: Look; children?: ReactNode }) {
  const { api } = useStore();
  const { settings } = useAppState();
  const { run, error, busy } = useRun();
  const chosen = settings.activeLookId === look.id;

  return (
    <li
      className={`min-w-0 rounded-card border bg-card ${chosen ? 'border-accent outline outline-accent' : 'border-line hover:border-muted'}`}
    >
      <button
        type="button"
        aria-label={chosen ? `${look.name}, applied. Apply again` : `Apply ${look.name}`}
        disabled={busy}
        onClick={() => void run(() => api.applyLook(look.id))}
        className="block w-full rounded-card"
      >
        <span className="block overflow-hidden rounded-t-[13px]" style={{ aspectRatio: screenShape() }}>
          <LookCanvas look={look} className="size-full" />
        </span>
      </button>
      <div className="flex min-h-11 items-center gap-0.5 py-1.5 pr-1.5 pl-3">
        <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
          <span className="truncate font-semibold">{look.name}</span>
          {chosen && (
            <span className="inline-flex items-center gap-1 rounded-control bg-accent px-1.5 text-small font-semibold text-accent-ink">
              <Check size={13} strokeWidth={3} aria-hidden />
              Applied
            </span>
          )}
        </p>
        {children}
      </div>
      {error && (
        <div className="px-3 pb-2">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </li>
  );
}
