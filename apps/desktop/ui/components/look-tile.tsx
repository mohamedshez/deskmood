'use client';

import type { ReactNode } from 'react';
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
    <li className="min-w-0">
      <button
        type="button"
        aria-label={chosen ? `${look.name}, applied. Apply again` : `Apply ${look.name}`}
        disabled={busy}
        onClick={() => void run(() => api.applyLook(look.id))}
        className="group block w-full"
      >
        <span className="block overflow-hidden" style={{ aspectRatio: screenShape() }}>
          <LookCanvas look={look} className="size-full" />
        </span>
        <span
          aria-hidden
          className={`block h-1.5 ${chosen ? 'bg-ink' : 'bg-transparent group-hover:bg-line group-focus-visible:bg-line'}`}
        />
      </button>
      <div className="flex min-h-8 items-center gap-1 pt-1">
        <p className="min-w-0 flex-1 truncate">
          <span className="font-semibold">{look.name}</span>
          {chosen && <span className="text-small text-muted"> Applied</span>}
        </p>
        {children}
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
