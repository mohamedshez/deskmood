'use client';

import { useState } from 'react';
import type { Look } from '@deskmood/core';
import { saveWallpaper } from '../lib/save-wallpaper';
import { useScreenSize } from '../lib/use-screen-size';
import { PATTERN_NAMES, PATTERN_ORDER } from '../lib/words';
import { useLook } from './look-provider';
import { Painting } from './painting';

const button = 'min-h-12 rounded-control px-5 py-2 font-bold';

type SliderProps = { label: string; min: number; max: number; value: number; unit: string; onChange: (value: number) => void };

function Slider({ label, min, max, value, unit, onChange }: SliderProps) {
  return (
    <label className="block">
      <span className="flex justify-between font-semibold">
        {label}
        <span className="font-normal text-muted tabular-nums">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        className="slider mt-1"
        min={min}
        max={max}
        value={value}
        aria-valuetext={`${value}${unit}`}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}

function Maker({ look }: { look: Look }) {
  const [drawn, setDrawn] = useState(look);
  const [message, setMessage] = useState('');
  const size = useScreenSize();
  const change = (part: Partial<Look>) => {
    setDrawn((before) => ({ ...before, ...part }));
    setMessage('');
  };

  const save = async () => {
    try {
      await saveWallpaper(drawn, size);
      setMessage('Saved with your downloads. Set it as your wallpaper in your system settings.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The picture could not be saved.');
    }
  };

  return (
    <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)]">
      {/* On a wide screen the picture runs off the right edge of the page. */}
      <div className="flex aspect-16/10 items-center justify-center self-start bg-panel max-lg:-mx-(--gutter) lg:order-2 lg:-mr-(--gutter)">
        <Painting
          look={drawn}
          width={size.width}
          height={size.height}
          className={size.width / size.height < 1.6 ? 'h-full w-auto' : 'h-auto w-full'}
        />
      </div>

      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="font-semibold">Pattern</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {PATTERN_ORDER.map((pattern) => (
              <label key={pattern} className="cursor-pointer text-[0.875rem] leading-tight">
                <input
                  type="radio"
                  name="pattern"
                  value={pattern}
                  checked={drawn.pattern === pattern}
                  onChange={() => change({ pattern })}
                  className="peer sr-only"
                />
                <span className="block border-2 border-transparent p-[3px] peer-checked:border-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                  <Painting look={{ ...look, pattern, position: 0.5, scale: 1 }} width={160} height={90} className="block h-auto w-full" />
                </span>
                <span className="mt-1 block px-[5px] peer-checked:font-bold">{PATTERN_NAMES[pattern]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Slider
          label="Position"
          min={0}
          max={100}
          value={Math.round(drawn.position * 100)}
          unit="%"
          onChange={(value) => change({ position: value / 100 })}
        />
        <Slider
          label="Stripe width"
          min={50}
          max={200}
          value={Math.round(drawn.scale * 100)}
          unit="%"
          onChange={(value) => change({ scale: value / 100 })}
        />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={save} className={`${button} cursor-pointer bg-accent text-on-accent hover:underline underline-offset-4`}>
            Save as PNG
          </button>
          <button
            type="button"
            onClick={() => change(look)}
            className={`${button} cursor-pointer border border-muted hover:border-ink`}
          >
            Start again
          </button>
        </div>
        <p role="status" className="min-h-[3em] text-[0.9375rem] text-muted">
          {message || `The picture will be ${size.width} by ${size.height} pixels, the size of this screen.`}
        </p>
      </div>
    </div>
  );
}

export function WallpaperMaker() {
  const { look } = useLook();
  return (
    <section aria-labelledby="maker" className="gutter border-t border-line py-20 md:py-28">
      <h2 id="maker">Take a wallpaper now</h2>
      <p className="mt-5 max-w-[62ch]">
        No need to install anything. Move the stripes of {look.name} until you like them and save the picture. It is
        drawn in your browser, by the same code the app uses.
      </p>
      {/* A new look starts from its own pattern and position. */}
      <Maker key={look.id} look={look} />
    </section>
  );
}
