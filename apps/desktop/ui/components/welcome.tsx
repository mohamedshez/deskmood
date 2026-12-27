'use client';

import { BRAND, DEFAULT_LOOK } from '@deskmood/core';
import { useAppState, useSave } from '../lib/app';
import { go, type View } from '../lib/views';
import { Button, ErrorText } from './controls';
import { LookCanvas } from './look-canvas';

export function Welcome() {
  const { save, error } = useSave();
  const { problem } = useAppState();

  function start(view: View) {
    go(view);
    void save({ welcomed: true });
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="relative min-h-32 flex-1">
        <LookCanvas look={DEFAULT_LOOK} className="absolute inset-0 size-full" />
      </div>
      <div className="grid items-end gap-x-12 gap-y-6 px-10 py-10 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          {problem && (
            <p role="alert" className="mb-4 max-w-[60ch] font-semibold text-bad">
              {problem}
            </p>
          )}
          <h1 className="display text-[clamp(2.25rem,6vw,4rem)] leading-[0.98]">Nothing changes until you ask</h1>
          <p className="mt-4 max-w-[60ch] text-lead text-muted">
            {BRAND.name} paints your wallpaper, widgets and sounds to match. It records your desktop before the first change, so
            you can always put it back.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button kind="main" autoFocus onClick={() => start('looks')}>
            Choose a look
          </Button>
          <Button onClick={() => start('home')}>Look around</Button>
          <ErrorText>{error}</ErrorText>
        </div>
      </div>
    </main>
  );
}
