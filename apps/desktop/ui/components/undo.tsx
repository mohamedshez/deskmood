'use client';

import { createContext, use, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Result } from '@deskmood/core';
import { useRun } from '../lib/app';
import { Button, ErrorText, IconButton } from './controls';

type Offer = { text: string; undo: () => Promise<Result> };
const UndoContext = createContext<(offer: Offer) => void>(() => {});

/** Offers to undo the last deletion. Stays until used or closed, so nobody has to hurry. */
export function UndoProvider({ children }: { children: React.ReactNode }) {
  const [offer, setOffer] = useState<Offer | null>(null);
  return (
    <UndoContext value={setOffer}>
      {children}
      <div role="region" aria-label="Undo" aria-live="polite">
        {offer && <UndoBar key={offer.text} offer={offer} onDone={() => setOffer(null)} />}
      </div>
    </UndoContext>
  );
}

export const useUndo = () => use(UndoContext);

function UndoBar({ offer, onDone }: { offer: Offer; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { run, error, busy } = useRun();

  useEffect(() => ref.current?.showPopover(), []);

  async function undo() {
    const result = await run(offer.undo);
    if (result.ok) onDone();
  }

  return (
    <div
      ref={ref}
      popover="manual"
      className="inset-auto right-6 bottom-6 m-0 max-w-[calc(100vw-3rem)] rounded-card border border-muted bg-card py-2 pr-2 pl-4 text-ink"
    >
      <div className="flex items-center gap-3">
        <span>{offer.text}</span>
        <Button onClick={undo} disabled={busy}>
          Undo
        </Button>
        <IconButton label="Close" onClick={onDone}>
          <X size={18} aria-hidden />
        </IconButton>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
