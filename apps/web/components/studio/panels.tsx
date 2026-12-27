'use client';

import { useState } from 'react';
import { BUILT_IN_LOOKS, WIDGET_IDS, type Effects, type Look, type WidgetId } from '@deskmood/core';
import { EXAMPLES, type Moment } from '../../lib/example-rules';
import { saveWallpaper, type Size } from '../../lib/save-wallpaper';
import { PATTERN_NAMES, PATTERN_ORDER } from '../../lib/words';
import { Painting } from '../painting';
import { PillButton } from '../ui/pill';
import { WIDGETS } from './desktop-stage';
import styles from './studio.module.css';

const about = 'text-small text-muted';

/** Drawn a little larger and centred, so that every stripe shows in a small circle. */
const SWATCHES = BUILT_IN_LOOKS.map((look) => ({ ...look, position: look.pattern === 'split' ? 0.62 : 0.5, scale: 1.25 }));

export function LookPanel({ look, choose }: { look: Look; choose: (id: string) => void }) {
  return (
    <fieldset>
      <legend className={about}>One set of colours and stripes for the whole desktop.</legend>
      <div className="mt-5 grid grid-cols-4 justify-items-center gap-y-4">
        {SWATCHES.map((swatch) => (
          <label key={swatch.id} className={`${styles.choice} p-1`} title={swatch.name}>
            <input
              type="radio"
              name="look"
              value={swatch.id}
              checked={swatch.id === look.id}
              onChange={() => choose(swatch.id)}
              className="sr-only"
            />
            <span className={`${styles.sample} size-12 rounded-full`}>
              <Painting look={swatch} width={96} height={96} />
            </span>
            <span className="sr-only">{swatch.name}</span>
          </label>
        ))}
      </div>
      {/* The radio button already says its name. */}
      <p aria-hidden="true" className="mt-5 text-center font-semibold">
        {look.name}
      </p>
    </fieldset>
  );
}

type SliderProps = { label: string; min: number; max: number; value: number; onChange: (value: number) => void };

function Slider({ label, min, max, value, onChange }: SliderProps) {
  return (
    <label className="block text-small font-semibold">
      <span className="flex justify-between">
        {label}
        <span className="font-normal text-muted tabular-nums">{value}%</span>
      </span>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        value={value}
        aria-valuetext={`${value}%`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}

export type Stripes = Pick<Look, 'pattern' | 'position' | 'scale'>;

type PatternPanelProps = {
  /** The chosen look as it comes. */
  look: Look;
  /** The same look with the visitor's changes. */
  drawn: Look;
  change: (part: Partial<Stripes>) => void;
  reset: () => void;
};

export function PatternPanel({ look, drawn, change, reset }: PatternPanelProps) {
  return (
    <>
      <fieldset>
        <legend className={about}>Every look has its own. Change it, move it, or make the stripes wider.</legend>
        <div className="mt-4 grid grid-cols-3 gap-x-4 gap-y-3">
          {PATTERN_ORDER.map((pattern) => (
            <label key={pattern} className={`${styles.choice} text-small`}>
              <input
                type="radio"
                name="pattern"
                value={pattern}
                checked={drawn.pattern === pattern}
                onChange={() => change({ pattern })}
                className="peer sr-only"
              />
              <span className={`${styles.sample} rounded-[8px]`}>
                <Painting look={{ ...look, pattern, position: 0.5, scale: 1 }} width={160} height={100} />
              </span>
              <span className="mt-2 block text-center text-muted peer-checked:font-semibold peer-checked:text-ink">
                {PATTERN_NAMES[pattern]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Slider
          label="Position"
          min={0}
          max={100}
          value={Math.round(drawn.position * 100)}
          onChange={(value) => change({ position: value / 100 })}
        />
        <Slider
          label="Stripe width"
          min={50}
          max={200}
          value={Math.round(drawn.scale * 100)}
          onChange={(value) => change({ scale: value / 100 })}
        />
      </div>
      <PillButton className="self-start" onClick={reset}>
        Start again
      </PillButton>
    </>
  );
}

type SwitchProps = { id: string; label: string; note: string; checked: boolean; onChange: () => void };

function SwitchRow({ id, label, note, checked, onChange }: SwitchProps) {
  return (
    <li className="border-t border-line first:border-0">
      <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-2.5">
        <span className="text-small">
          <span className="block font-semibold">{label}</span>
          <span id={id} className="block text-muted">
            {note}
          </span>
        </span>
        <input type="checkbox" role="switch" className="switch" checked={checked} onChange={onChange} aria-label={label} aria-describedby={id} />
      </label>
    </li>
  );
}

export function WidgetsPanel({ on, toggle }: { on: ReadonlySet<WidgetId>; toggle: (id: WidgetId) => void }) {
  return (
    <fieldset>
      <legend className={about}>Small panels that sit on the desktop. In the app, each one is off until you turn it on.</legend>
      <ul className="mt-2 -mb-2.5">
        {WIDGET_IDS.map((id) => (
          <SwitchRow
            key={id}
            id={`widget-${id}`}
            label={WIDGETS[id].name}
            note={WIDGETS[id].about}
            checked={on.has(id)}
            onChange={() => toggle(id)}
          />
        ))}
      </ul>
    </fieldset>
  );
}

type RulesPanelProps = { moments: ReadonlySet<Moment>; toggle: (moment: Moment) => void; effects: Effects; look: Look };

export function RulesPanel({ moments, toggle, effects, look }: RulesPanelProps) {
  return (
    <>
      <fieldset>
        <legend className={about}>The desktop can change by itself. Pretend that one of these is true.</legend>
        <ul className="mt-2">
          {EXAMPLES.map(({ moment, pretend, sentence }) => (
            <SwitchRow
              key={moment}
              id={`rule-${moment}`}
              label={pretend}
              note={sentence}
              checked={moments.has(moment)}
              onChange={() => toggle(moment)}
            />
          ))}
        </ul>
      </fieldset>
      <p aria-live="polite" className="text-small">
        The look is <strong>{look.name}</strong>. Widgets are <strong>{effects.widgetsHidden ? 'hidden' : 'showing'}</strong>. Sounds
        are <strong>{effects.soundsMuted ? 'muted' : 'on'}</strong>.
      </p>
    </>
  );
}

export function WallpaperPanel({ look, size }: { look: Look; size: Size }) {
  /** What happened, and to which picture, so the message goes when the picture changes. */
  const [result, setResult] = useState<{ look: Look; message: string } | null>(null);

  const save = async () => {
    try {
      await saveWallpaper(look, size);
      setResult({ look, message: 'Saved with your downloads. Set it as your wallpaper in your system settings.' });
    } catch (error) {
      setResult({ look, message: error instanceof Error ? error.message : 'The picture could not be saved.' });
    }
  };

  return (
    <>
      <p className={about}>Take this design with you, without installing anything. It is drawn in your browser.</p>
      <PillButton className="self-start" onClick={save}>
        Save as PNG
      </PillButton>
      <p role="status" className={`${about} min-h-[3lh]`}>
        {result?.look === look
          ? result.message
          : `The picture will be ${size.width} by ${size.height} pixels, the size of this screen.`}
      </p>
    </>
  );
}
