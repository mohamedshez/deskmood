'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { PATTERNS, type Look } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../lib/app';
import { PATTERN_TEXT } from '../lib/describe';
import { percent } from '../lib/format';
import { lookProblem, withLook } from '../lib/looks';
import { Button, Choice, ErrorText, IconButton, Slider } from './controls';
import { LookCanvas, screenShape } from './look-canvas';
import { Modal } from './modal';

const MODES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export function LookEditor({ start, onClose }: { start: Look; onClose: () => void }) {
  const store = useStore();
  const { settings } = useAppState();
  const [look, setLook] = useState(start);
  const { run, error, busy } = useRun();
  const problem = lookProblem(look);
  const change = (part: Partial<Look>) => setLook((l) => ({ ...l, ...part }));
  // Decided once: a new look is saved before it is applied, and the title must not change in between.
  const [known] = useState(() => settings.customLooks.some((l) => l.id === start.id));
  const inUse = settings.activeLookId === start.id;

  async function save(apply: boolean) {
    const result = await run(async () => {
      const saved = await store.save({ customLooks: withLook(settings.customLooks, { ...look, name: look.name.trim() }) });
      return saved.ok && apply ? store.api.applyLook(look.id) : saved;
    });
    if (result.ok) onClose();
  }

  return (
    <Modal title={known ? 'Edit look' : 'Make a look'} onClose={onClose} className="w-[60rem]">
      <form
        className="grid gap-x-8 gap-y-6 md:grid-cols-[minmax(0,1.25fr)_minmax(17rem,1fr)]"
        onSubmit={(e) => {
          e.preventDefault();
          void save(true);
        }}
      >
        <div>
          <div style={{ aspectRatio: screenShape() }} className="overflow-hidden">
            <LookCanvas look={look} className="size-full" />
          </div>
          <p className="display mt-3 text-[1.75rem] leading-tight break-words">{look.name || 'No name yet'}</p>
        </div>

        <div className="space-y-4">
          <label className="block">
            Name
            <input
              className="field mt-1 w-full"
              value={look.name}
              maxLength={40}
              aria-invalid={!look.name.trim()}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <Choice legend="Suits a desktop that is" value={look.mode} options={MODES} onChange={(mode) => change({ mode })} />
          <Colours look={look} change={change} />
          <label className="block">
            Pattern
            <select
              className="field mt-1 w-full"
              value={look.pattern}
              onChange={(e) => change({ pattern: PATTERNS.find((p) => p === e.target.value) ?? look.pattern })}
            >
              {PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {PATTERN_TEXT[p]}
                </option>
              ))}
            </select>
          </label>
          <Slider label="Position" value={look.position} min={0} max={1} step={0.01} show={percent100} onChange={(position) => change({ position })} />
          <Slider label="Width" value={look.scale} min={0.5} max={2} step={0.05} show={percent100} onChange={(scale) => change({ scale })} />
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5 actions md:col-span-2">
          <Button kind="main" type="submit" disabled={busy || problem !== null}>
            {inUse ? 'Save and repaint' : 'Save and apply'}
          </Button>
          {!inUse && (
            <Button disabled={busy || problem !== null} onClick={() => void save(false)}>
              Save only
            </Button>
          )}
          <Button onClick={onClose}>Cancel</Button>
          <ErrorText>{error ?? problem}</ErrorText>
        </div>
      </form>
    </Modal>
  );
}

const percent100 = (value: number) => percent(value * 100);

function Colours({ look, change }: { look: Look; change: (part: Partial<Look>) => void }) {
  const { stripes } = look;
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-3">
        <input type="color" className="swatch" value={look.base} onChange={(e) => change({ base: e.target.value.toUpperCase() })} />
        Base colour
      </label>
      <fieldset>
        <legend className="mb-1.5">Stripe colours, in order</legend>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {stripes.map((colour, i) => (
            <span key={i} className="flex items-center">
              <input
                type="color"
                className="swatch"
                aria-label={`Stripe ${i + 1}`}
                value={colour}
                onChange={(e) => change({ stripes: stripes.with(i, e.target.value.toUpperCase()) })}
              />
              {stripes.length > 2 && (
                <IconButton label={`Remove stripe ${i + 1}`} onClick={() => change({ stripes: stripes.toSpliced(i, 1) })} className="w-6!">
                  <X size={14} aria-hidden />
                </IconButton>
              )}
            </span>
          ))}
          {stripes.length < 4 && (
            <IconButton label="Add a stripe" onClick={() => change({ stripes: [...stripes, stripes[0] ?? look.base] })}>
              <Plus size={18} aria-hidden />
            </IconButton>
          )}
        </div>
      </fieldset>
    </div>
  );
}
