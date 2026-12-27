'use client';

import { useState } from 'react';
import { findLook, resolveEffects } from '@deskmood/core';
import { clockFor, EXAMPLES, factsFor, type Moment } from '../lib/example-rules';
import { DesktopDrawing } from './desktop-drawing';
import { useLook } from './look-provider';

const rules = EXAMPLES.map(({ rule }) => rule);

/** A drawn desktop and three real rules. Switching a moment on runs the app's own rule engine. */
export function WholeDesktop() {
  const { look } = useLook();
  const [moments, setMoments] = useState<ReadonlySet<Moment>>(new Set());
  const effects = resolveEffects({ rules, paused: false }, factsFor(moments));
  const shown = findLook(effects.lookId, []) ?? look;

  const toggle = (moment: Moment) =>
    setMoments((before) => {
      const next = new Set(before);
      if (!next.delete(moment)) next.add(moment);
      return next;
    });

  return (
    <section aria-labelledby="desktop" className="gutter py-20 md:py-28">
      <h2 id="desktop" className="max-w-[17em]">
        Wallpaper, widgets and sounds from one set of colours
      </h2>
      <p className="mt-5 max-w-[62ch]">
        Choose a look and turn on the parts you want: a clock, a system monitor, a timer, a note, a thin strip of
        figures, and short sounds for moments such as the timer ending. Then let rules change things for you. Try it
        here: the drawing follows the same rules as the app.
      </p>

      <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <figure>
          <DesktopDrawing look={shown} widgets={!effects.widgetsHidden} time={clockFor(moments)} />
          <figcaption className="mt-3 text-[0.9375rem] text-muted">
            A drawing, with example figures. In the app, every widget and sound is off until you turn it on.
          </figcaption>
        </figure>

        <div>
          <fieldset>
            <legend className="text-[1.25rem] leading-tight font-bold">Pretend that</legend>
            <ul className="mt-2">
              {EXAMPLES.map(({ moment, pretend, sentence, rule }) => {
                const active = effects.activeRules.some(({ id }) => id === rule.id);
                return (
                  <li key={moment} className="border-b border-line py-4">
                    <label className="flex cursor-pointer items-start justify-between gap-4 font-semibold">
                      {pretend}
                      <input
                        type="checkbox"
                        role="switch"
                        className="switch"
                        checked={moments.has(moment)}
                        onChange={() => toggle(moment)}
                        aria-describedby={`rule-${rule.id}`}
                      />
                    </label>
                    <p
                      id={`rule-${rule.id}`}
                      className={`mt-1 max-w-[42ch] text-[0.9375rem] leading-normal ${active ? 'text-ink' : 'text-muted'}`}
                    >
                      {sentence}
                    </p>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <p aria-live="polite" className="mt-5 max-w-[42ch]">
            The look is <strong>{shown.name}</strong>. Widgets are{' '}
            <strong>{effects.widgetsHidden ? 'hidden' : 'showing'}</strong>. Sounds are{' '}
            <strong>{effects.soundsMuted ? 'muted' : 'on'}</strong>.
          </p>
        </div>
      </div>
    </section>
  );
}
