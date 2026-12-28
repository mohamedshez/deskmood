'use client';

import { BRAND } from '@deskmood/core';
import { useAppState, useNow, useRun, useStore } from '../../lib/app';
import { countdown } from '../../lib/format';
import type { FaceProps } from './widget-face';

const CHOICES = [5, 15, 25];

export function TimerFace({ paint, live }: FaceProps) {
  const { timer } = useAppState();
  const { api } = useStore();
  const { run, error } = useRun();
  const now = useNow(250);
  const left = timer ? Math.max(0, timer.endsAt - now) : 0;
  const part = timer ? left / (timer.minutes * 60_000) : 0;

  return (
    <div className="flex size-full flex-col justify-center px-4">
      <p role="timer" className="text-[2.75rem] leading-none font-extrabold tracking-tight [font-stretch:112%]">
        {countdown(left)}
      </p>
      {timer && (
        <div className="relative mt-2.5 h-1.5">
          <div className="absolute inset-0 opacity-25" style={{ background: paint.ink }} />
          <div className="absolute inset-y-0 left-0" style={{ background: paint.mark, width: `${part * 100}%` }} />
        </div>
      )}
      {live ? (
        <div className="mt-2.5 flex gap-3 text-small font-semibold">
          {timer ? (
            <button type="button" className="hover:underline underline-offset-2 outline-current" onClick={() => void run(() => api.stopTimer())}>
              Stop
            </button>
          ) : (
            CHOICES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className="hover:underline underline-offset-2 outline-current"
                onClick={() => void run(() => api.startTimer(minutes))}
              >
                {minutes} min
              </button>
            ))
          )}
        </div>
      ) : (
        !timer && <p className="mt-2 text-small font-medium">Start it in {BRAND.name}</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
