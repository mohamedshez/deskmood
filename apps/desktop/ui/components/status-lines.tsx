'use client';

import { TriangleAlert } from 'lucide-react';
import { useAppState } from '../lib/app';
import { effectsText } from '../lib/describe';

/** Says why the desktop looks the way it does: a problem, a pause, or a rule. */
export function StatusLines() {
  const state = useAppState();
  const effects = effectsText(state);
  const { paused } = state.settings;
  if (!state.problem && !paused && !effects) return null;

  return (
    <div data-status className={`border-b border-line px-8 pb-2.5 text-small ${state.platform === 'macos' ? 'pt-2.5 md:pt-11' : 'pt-2.5'}`}>
      {state.problem && (
        <p role="alert" className="flex items-start gap-2 font-semibold text-bad">
          <TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" />
          {state.problem}
        </p>
      )}
      <div aria-live="polite">
        {paused && <p>Everything is paused. Widgets are hidden, sounds are muted and rules wait. No rule chooses your look.</p>}
        {effects && (
          <p>
            {effects}{' '}
            <a href="#rules" className="underline underline-offset-2">
              See rules
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
