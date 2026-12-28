'use client';

import { TriangleAlert } from 'lucide-react';
import { useAppState, useStore } from '../lib/app';
import { effectsText } from '../lib/describe';

/** Says why the desktop looks the way it does: a problem, a pause, or a rule. */
export function StatusLines() {
  const { api } = useStore();
  const state = useAppState();
  const effects = effectsText(state);
  const { paused } = state.settings;
  if (!state.problem && !paused && !effects) return null;

  return (
    <div data-status className="mx-4 mb-1 rounded-control border border-line bg-card px-4 py-2 text-small md:mx-8">
      {state.problem && (
        <p role="alert" className="flex items-start gap-2 font-semibold text-bad">
          <TriangleAlert size={16} aria-hidden className="mt-0.5 flex-none" />
          <span>{state.problem}</span>
          {state.canDismissSettingsWarning && (
            <button type="button" className="ml-auto shrink-0 text-ink underline-offset-2 hover:underline" aria-label="Dismiss settings warning"
              onClick={() => void api.dismissSettingsWarning()}>
              Dismiss
            </button>
          )}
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
