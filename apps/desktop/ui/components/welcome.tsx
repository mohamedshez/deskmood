'use client';

import Image from 'next/image';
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
    <main className="grid min-h-dvh place-items-center p-4 sm:p-8">
      <div className="w-full max-w-3xl overflow-hidden rounded-card border border-line bg-card">
        <div className="relative h-[clamp(8rem,38dvh,18rem)] border-b border-line">
          <LookCanvas look={DEFAULT_LOOK} className="absolute inset-0 size-full" />
          <Image src="/midnight.png" alt="" width={128} height={128} unoptimized className="absolute inset-0 m-auto size-24 drop-shadow-lg sm:size-28" />
        </div>
        <div className="p-6 sm:p-8">
          {problem && (
            <p role="alert" className="mb-4 max-w-[60ch] font-semibold text-bad">
              {problem}
            </p>
          )}
          <h1 className="display text-[clamp(2rem,6vw,2.75rem)] leading-[1.02]">Nothing changes until you ask</h1>
          <p className="mt-3 max-w-[60ch] text-lead text-muted">
            {BRAND.name} paints your wallpaper, widgets and sounds to match. It records your desktop before the first change, so
            you can always put it back.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button kind="main" autoFocus onClick={() => start('looks')}>
              Choose a look
            </Button>
            <Button onClick={() => start('home')}>Look around</Button>
            <ErrorText>{error}</ErrorText>
          </div>
        </div>
      </div>
    </main>
  );
}
