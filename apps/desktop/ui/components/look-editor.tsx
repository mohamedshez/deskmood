'use client';

import { useState } from 'react';
import { Plus, Redo2, Undo2, X } from 'lucide-react';
import { PATTERNS, type Look } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../lib/app';
import { PATTERN_TEXT } from '../lib/describe';
import { edit, redo, seal, startHistory, undo } from '../lib/draft-history';
import { percent } from '../lib/format';
import { lookProblem, withLook } from '../lib/looks';
import { ColourField } from './colour-field';
import { Button, Choice, ErrorText, IconButton, Slider } from './controls';
import { LookCanvas, screenShape } from './look-canvas';
import { Modal } from './modal';

const MODES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

/** Edits that name the same field join into one undo step until the pointer or the focus moves on. */
type Change = (part: Partial<Look>, field?: string) => void;

export function LookEditor({ start, onClose }: { start: Look; onClose: () => void }) {
  const store = useStore();
  const { settings } = useAppState();
  const [history, setHistory] = useState(() => startHistory(start));
  const look = history.now;
  const { run, error, busy } = useRun();
  const problem = lookProblem(look);
  const change: Change = (part, field) => setHistory((h) => edit(h, part, field));
  const untouched = edit(history, start) === history;
  const endStep = () => setHistory(seal);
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
    <Modal title={known ? 'Edit look' : 'Make a look'} onClose={onClose} className="w-[68rem]">
      <form
        className="space-y-6"
        onPointerDownCapture={endStep}
        onBlur={endStep}
        onSubmit={(e) => {
          e.preventDefault();
          void save(true);
        }}
      >
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 content-start gap-x-8 gap-y-4 md:max-lg:col-span-2 md:max-lg:grid-cols-2 md:max-lg:items-end">
            <div style={{ aspectRatio: screenShape() }} className="overflow-hidden rounded-card">
              <LookCanvas look={look} className="size-full" />
            </div>
            <div className="min-w-0 space-y-4">
              <p className="display text-[1.75rem] leading-tight break-words">{look.name || 'No name yet'}</p>
              <label className="block">
                Name
                <input
                  className="field mt-1 w-full"
                  value={look.name}
                  maxLength={40}
                  aria-invalid={!look.name.trim()}
                  onChange={(e) => change({ name: e.target.value }, 'name')}
                />
              </label>
            </div>
          </div>
          <Colours look={look} change={change} />
          <section className="min-w-0 space-y-4">
            <h2 className="text-lead font-bold">Pattern and style</h2>
            <Choice legend="Suits a desktop that is" value={look.mode} options={MODES} onChange={(mode) => change({ mode })} />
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
            <Slider
              label="Position"
              value={look.position}
              min={0}
              max={1}
              step={0.01}
              show={percent100}
              onChange={(position) => change({ position }, 'position')}
            />
            <Slider
              label="Width"
              value={look.scale}
              min={0.5}
              max={2}
              step={0.05}
              show={percent100}
              onChange={(scale) => change({ scale }, 'scale')}
            />
          </section>
        </div>

        <div className="actions flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <div className="flex items-center gap-1">
            <IconButton label="Undo" disabled={history.past.length === 0} onClick={() => setHistory(undo)}>
              <Undo2 size={18} aria-hidden />
            </IconButton>
            <IconButton label="Redo" disabled={history.future.length === 0} onClick={() => setHistory(redo)}>
              <Redo2 size={18} aria-hidden />
            </IconButton>
          </div>
          <Button disabled={untouched} onClick={() => change(start)}>
            Start over
          </Button>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
            <ErrorText>{error ?? problem}</ErrorText>
            <Button onClick={onClose}>Cancel</Button>
            {!inUse && (
              <Button disabled={busy || problem !== null} onClick={() => void save(false)}>
                Save only
              </Button>
            )}
            <Button kind="main" type="submit" disabled={busy || problem !== null}>
              {inUse ? 'Save and repaint' : 'Save and apply'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

const percent100 = (value: number) => percent(value * 100);

const ORDINALS = ['first', 'second', 'third', 'fourth'];

function Colours({ look, change }: { look: Look; change: Change }) {
  const { stripes } = look;
  return (
    <section className="min-w-0 space-y-4">
      <h2 className="text-lead font-bold">Colours</h2>
      <div className="flex items-center gap-1 pr-9">
        <ColourField label="Base colour" hexLabel="Hex value for the base" value={look.base} onChange={(base) => change({ base }, 'base')} />
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-small text-muted">Stripe colours, in order</legend>
        <div className="space-y-2">
          {stripes.map((colour, i) => (
            <div key={i} className={`flex items-center gap-1 ${stripes.length > 2 ? '' : 'pr-9'}`}>
              <ColourField
                label={`Stripe ${i + 1}`}
                hexLabel={`Hex value for the ${ORDINALS[i]} stripe`}
                value={colour}
                onChange={(to) => to !== colour && change({ stripes: stripes.with(i, to) }, `stripe ${i}`)}
              />
              {stripes.length > 2 && (
                <IconButton label={`Remove stripe ${i + 1}`} onClick={() => change({ stripes: stripes.toSpliced(i, 1) })}>
                  <X size={16} aria-hidden />
                </IconButton>
              )}
            </div>
          ))}
        </div>
        {stripes.length < 4 && (
          <Button className="mt-3" onClick={() => change({ stripes: [...stripes, stripes[0] ?? look.base] })}>
            <Plus size={16} aria-hidden />
            Add a stripe
          </Button>
        )}
      </fieldset>
    </section>
  );
}
