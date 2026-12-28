'use client';

import { useRef, useState } from 'react';
import { WALLPAPER_SIZES, CATEGORIES, GALLERY, type Category, photoWarning, BUILT_IN_LOOKS, WIDGET_IDS, type Effects, type Look, type WidgetId } from '@deskmood/core';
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

type WallpaperProps = {
  look: Look;
  screen: Size;
  preset: string;
  setPreset: (id: string) => void;
  size: Size;
  photo: HTMLImageElement | null;
  select: (photo: HTMLImageElement | null) => void;
};

export function WallpaperPanel({ screen, preset, setPreset, look, size, photo, select }: WallpaperProps) {
  const [category, setCategory] = useState<Category>('Space');
  const [page, setPage] = useState(0);
  const items = GALLERY.filter((item) => item.category === category);
  const selected = GALLERY.find(({ id }) => photo?.src.endsWith(`/gallery/${id}.jpg`));
  const perPage = 4;
  const pages = Math.ceil(items.length / perPage);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<{ source: Look | HTMLImageElement; size: Size } | null>(null);
  const warning = photo && photoWarning({ width: photo.naturalWidth, height: photo.naturalHeight }, size);

  async function choose(file: File | string) {
    setError('');
    if (typeof file !== 'string' && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG or WebP picture.');
      return;
    }
    setBusy(true);
    const image = new Image();
    image.src = typeof file === 'string' ? file : URL.createObjectURL(file);
    try {
      await image.decode();
      select(image);
    } catch {
      if (typeof file !== 'string') URL.revokeObjectURL(image.src);
      setError('This picture could not be opened. Try another file.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      await saveWallpaper(look, size, photo);
      setSaved({ source: photo ?? look, size });
    } catch {
      setError('This picture could not be saved. Try another picture.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className={about}>Your picture stays in this browser.{photo && ` Original: ${photo.naturalWidth} × ${photo.naturalHeight}.`}</p>
      <label className="flex min-w-0 flex-col gap-2 text-small font-semibold">
        Wallpaper size
        <select className="min-h-11 w-full rounded-full bg-fill px-3" value={preset} disabled={busy}
          onChange={(event) => setPreset(event.target.value)}>
          <option value="">This screen · {screen.width} × {screen.height}</option>
          {WALLPAPER_SIZES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div className="flex items-center justify-between gap-2">
        <select aria-label="Wallpaper category" className="min-h-11 min-w-0 rounded-full bg-fill px-3 text-small font-semibold"
          value={category} onChange={(event) => {
            setCategory(event.target.value as Category);
            setPage(0);
          }}>
          {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
        </select>
        <div className="flex items-center gap-1">
          <PillButton size="round" aria-label="Previous wallpapers" onClick={() => setPage((page + pages - 1) % pages)}>←</PillButton>
          <span aria-live="polite" className="text-small tabular-nums">{page + 1}/{pages}</span>
          <PillButton size="round" aria-label="Next wallpapers" onClick={() => setPage((page + 1) % pages)}>→</PillButton>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label={`${category} wallpapers`}>
        {items.slice(page * perPage, (page + 1) * perPage).map(({ id, name, credit }) => (
          <button key={id} type="button" disabled={busy} aria-label={name} title={credit}
            aria-pressed={selected?.id === id}
            onClick={() => void choose(`/gallery/${id}.jpg`)}
            className="rounded-xl text-left text-small font-medium aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2">
            <span className="mb-1 block aspect-video rounded-xl bg-cover bg-center" style={{ backgroundImage: `url(/preview/${id}.jpg)` }} />
            {name}
          </button>
        ))}
      </div>
      {selected && <p className={about} aria-live="polite">{selected.name} · {selected.credit}</p>}
      <input ref={picker} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void choose(file);
      }} />
      <PillButton disabled={busy} onClick={() => picker.current?.click()}>{photo ? 'Change picture' : 'Use your own picture'}</PillButton>
      {photo && <button className="link self-start text-small" disabled={busy} onClick={() => { select(null); setError(''); }}>Use the painted look</button>}
      {warning && <p role="status" className="text-small">{warning}</p>}
      {error && <p role="alert" className="text-small">{error}</p>}
      <PillButton kind="grey" disabled={busy} onClick={save}>Save as PNG</PillButton>
      {saved?.source === (photo ?? look) && saved.size.width === size.width && saved.size.height === size.height && !error && <p role="status" className={about}>Saved with your downloads. Set it as your wallpaper in your system settings.</p>}
    </>
  );
}
