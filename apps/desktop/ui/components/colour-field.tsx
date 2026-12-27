'use client';

import { useState } from 'react';
import { parseHex } from '../lib/draft-history';

type Props = {
  label: string;
  /** Must not contain the label, so that asking for the label finds only the colour picker. */
  hexLabel: string;
  value: string;
  onChange: (value: string) => void;
};

/** A colour picker with its hex value beside it, which can be typed too. */
export function ColourField({ label, hexLabel, value, onChange }: Props) {
  const [typed, setTyped] = useState<string | null>(null);

  function type(text: string) {
    setTyped(text);
    // Three digits may be the start of six, so the short form waits until the field is left.
    const colour = parseHex(text);
    if (colour && text.replace('#', '').trim().length === 6) onChange(colour);
  }
  function finish() {
    const colour = typed === null ? null : parseHex(typed);
    if (colour) onChange(colour);
    setTyped(null);
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <label className="flex min-w-0 flex-1 items-center justify-between gap-3">
        {label}
        <input type="color" className="swatch" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
      </label>
      <input
        className="field w-24 flex-none tabular-nums"
        aria-label={hexLabel}
        aria-invalid={typed !== null && parseHex(typed) === null}
        value={typed ?? value}
        maxLength={9}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => type(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          // Enter takes the colour. It must not save the look as well.
          e.preventDefault();
          if (typed !== null && !parseHex(typed)) return;
          // Leaving the field ends the undo step, so the next colour typed here can be undone by itself.
          const field = e.currentTarget;
          field.blur();
          field.focus();
        }}
      />
    </div>
  );
}
