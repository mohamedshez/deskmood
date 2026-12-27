'use client';

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';

const BUTTON =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-control px-3.5 py-1.5 font-semibold disabled:opacity-45';
const KIND = {
  main: 'bg-accent text-accent-ink hover:enabled:opacity-90',
  plain: 'border border-line bg-panel hover:enabled:border-muted',
  danger: 'bg-bad text-paper hover:enabled:bg-bad/85',
} as const;

export function Button({ kind = 'plain', className = '', ...props }: ComponentProps<'button'> & { kind?: keyof typeof KIND }) {
  return <button type="button" className={`${BUTTON} ${KIND[kind]} ${className}`} {...props} />;
}

/** A square button showing only an icon. The label is read out and shown on hover. */
export function IconButton({ label, className = '', ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-8 flex-none items-center justify-center rounded-control text-muted hover:enabled:bg-panel hover:enabled:text-ink disabled:opacity-35 ${className}`}
      {...props}
    />
  );
}

export function LinkButton({ className = '', ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={`font-semibold underline decoration-1 underline-offset-4 hover:decoration-2 ${className}`}
      {...props}
    />
  );
}

export function ErrorText({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="text-small text-bad">
      {children}
    </p>
  ) : null;
}

type SwitchProps = { label: ReactNode; note?: ReactNode; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean };

export function Switch({ label, note, checked, onChange, disabled }: SwitchProps) {
  return (
    <label className="flex items-start justify-between gap-6">
      <span>
        <span className="font-semibold">{label}</span>
        {note && <span className="block text-small text-muted">{note}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch mt-0.5"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export function Check({ label, checked, onChange, disabled }: Omit<SwitchProps, 'note'>) {
  return (
    <label className="flex items-center gap-2.5">
      <input type="checkbox" className="check" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

type SliderProps = {
  label: string;
  /** Hides the visible label where a table heading already says it. */
  bare?: boolean;
  value: number;
  min: number;
  max: number;
  step: number;
  show: (value: number) => string;
  onChange: (value: number) => void;
  disabled?: boolean;
};

/** Moves freely under the pointer, and reports a value once it rests for a moment. */
export function Slider({ label, bare, value, min, max, step, show, onChange, disabled }: SliderProps) {
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = draft ?? value;

  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: number) {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      onChange(next);
      setDraft(null);
    }, 100);
  }

  const input = (
    <input
      type="range"
      className="slider"
      style={{ '--fill': `${((shown - min) / (max - min)) * 100}%` } as React.CSSProperties}
      {...{ min, max, step, disabled }}
      value={shown}
      aria-label={label}
      aria-valuetext={show(shown)}
      onChange={(e) => change(e.target.valueAsNumber)}
    />
  );
  const figure = <span className="w-12 flex-none text-right text-small text-muted tabular-nums">{show(shown)}</span>;

  if (bare) {
    return (
      <span className="flex items-center gap-2">
        {input}
        {figure}
      </span>
    );
  }
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3" aria-hidden>
        <span>{label}</span>
        {figure}
      </div>
      {input}
    </div>
  );
}

type ChoiceProps<T extends string> = {
  legend: string;
  hideLegend?: boolean;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

/** A row of radio buttons drawn as one joined strip. */
export function Choice<T extends string>({ legend, hideLegend, value, options, onChange }: ChoiceProps<T>) {
  return (
    <fieldset>
      <legend className={hideLegend ? 'sr-only' : 'mb-1.5'}>{legend}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-control border border-line bg-panel p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="rounded-[5px] px-3 py-1 text-muted hover:text-ink has-checked:bg-ink has-checked:font-semibold has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <input type="radio" name={legend} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PageTitle({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="display text-[2rem] leading-tight">{children}</h1>
      {note && <p className="mt-2 max-w-[62ch] text-muted">{note}</p>}
    </header>
  );
}

/** A card: a heading, one line about it, then its content. */
export function Section({ title, note, children, className = '' }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-card border border-line bg-card p-5 ${className}`}>
      <h2 className="text-lead font-bold">{title}</h2>
      {note && <p className="mt-0.5 max-w-[70ch] text-small text-muted">{note}</p>}
      <div className="mt-4 min-w-0 space-y-4">{children}</div>
    </section>
  );
}

/** Lays cards out side by side where there is room. A card with `lg:col-span-2` takes the full width. */
export function Cards({ children }: { children: ReactNode }) {
  return <div className="grid items-start gap-4 lg:grid-cols-2">{children}</div>;
}
