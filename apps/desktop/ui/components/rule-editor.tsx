'use client';

import { useEffect, useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { allLooks, findLook, type Condition, type Rule } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../lib/app';
import { DAYS, ruleSentence } from '../lib/describe';
import { CONDITION_TEXT, newCondition, ruleProblem } from '../lib/rules';
import { Button, Check, ErrorText, IconButton } from './controls';
import { Modal } from './modal';

const MOST_CONDITIONS = 6;
const TYPES = Object.keys(CONDITION_TEXT) as Condition['type'][];

export function RuleEditor({ start, onClose }: { start: Rule; onClose: () => void }) {
  const store = useStore();
  const { settings } = useAppState();
  const [rule, setRule] = useState(start);
  // One key for each condition. Number fields keep their own text, so a row must not take over a removed row's fields.
  const [keys, setKeys] = useState(() => start.when.map(() => crypto.randomUUID()));
  const { run, error, busy } = useRun();
  const problem = ruleProblem(rule);
  // Decided once: saving adds the rule before this closes, and the title must not change.
  const [known] = useState(() => settings.rules.some((r) => r.id === start.id));
  const { when } = rule;

  function addCondition() {
    setRule({ ...rule, when: [...when, newCondition('on-battery')] });
    setKeys([...keys, crypto.randomUUID()]);
  }

  function removeCondition(i: number) {
    setRule({ ...rule, when: when.toSpliced(i, 1) });
    setKeys(keys.toSpliced(i, 1));
  }

  async function save() {
    const next = { ...rule, name: rule.name.trim() };
    const rules = known ? settings.rules.map((r) => (r.id === next.id ? next : r)) : [...settings.rules, next];
    const result = await run(() => store.save({ rules }));
    if (result.ok) onClose();
  }

  return (
    <Modal title={known ? 'Edit rule' : 'Make a rule'} onClose={onClose} className="w-[44rem]">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="block rounded-card bg-panel p-4">
          <span className="text-lead font-bold">Name</span>
          <input className="field mt-2 w-full" value={rule.name} maxLength={60} onChange={(e) => setRule({ ...rule, name: e.target.value })} />
        </label>

        <fieldset className="rounded-card bg-panel p-4">
          <legend className="sr-only">When</legend>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-lead">
            <span className="font-bold">When</span>
            {when.length > 1 ? (
              <>
                <select
                  aria-label="How many must be true"
                  className="field"
                  value={rule.match}
                  onChange={(e) => setRule({ ...rule, match: e.target.value === 'any' ? 'any' : 'all' })}
                >
                  <option value="all">all</option>
                  <option value="any">any</option>
                </select>
                of these are true
              </>
            ) : (
              'this is true'
            )}
          </div>
          <ul className="divide-y divide-line">
            {when.map((condition, i) => (
              <li key={keys[i]} className="flex items-start gap-2 py-3">
                <ConditionFields condition={condition} onChange={(next) => setRule({ ...rule, when: when.with(i, next) })} />
                {when.length > 1 && (
                  <IconButton label={`Remove condition ${i + 1}`} onClick={() => removeCondition(i)}>
                    <X size={16} aria-hidden />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
          {when.length < MOST_CONDITIONS && (
            <Button className="mt-1 bg-card!" onClick={addCondition}>
              <Plus size={16} aria-hidden />
              Add a condition
            </Button>
          )}
        </fieldset>

        <Then rule={rule} onChange={(then) => setRule({ ...rule, then })} />

        <div className="actions space-y-3 pt-2">
          <p className="max-w-[62ch]" aria-live="polite">
            {problem ? <span className="text-muted">{problem}</span> : ruleSentence(rule, settings.customLooks)}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="main" type="submit" disabled={busy || problem !== null}>
              Save rule
            </Button>
            <Button onClick={onClose}>Cancel</Button>
            <ErrorText>{error}</ErrorText>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Then({ rule, onChange }: { rule: Rule; onChange: (then: Rule['then']) => void }) {
  const { settings } = useAppState();
  const { then } = rule;
  return (
    <fieldset className="rounded-card bg-panel p-4">
      <legend className="sr-only">then</legend>
      <p aria-hidden className="mb-3 text-lead font-bold">
        Then
      </p>
      <div className="space-y-2.5">
        <label className="flex flex-wrap items-center gap-2">
          change the look to
          <select className="field" value={then.lookId ?? ''} onChange={(e) => onChange({ ...then, lookId: e.target.value || null })}>
            <option value="">no change</option>
            {then.lookId !== null && !findLook(then.lookId, settings.customLooks) && (
              <option value={then.lookId}>a look that was deleted</option>
            )}
            {allLooks(settings.customLooks).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <Check
          label="hide the widgets"
          checked={then.hideWidgets || then.pauseEffects}
          onChange={(hideWidgets) => onChange({ ...then, hideWidgets, muteSounds: then.muteSounds || then.pauseEffects, pauseEffects: false })}
        />
        <Check
          label="mute the sounds"
          checked={then.muteSounds || then.pauseEffects}
          onChange={(muteSounds) => onChange({ ...then, muteSounds, hideWidgets: then.hideWidgets || then.pauseEffects, pauseEffects: false })}
        />
      </div>
    </fieldset>
  );
}

type FieldsProps = { condition: Condition; onChange: (next: Condition) => void };

function ConditionFields({ condition: c, onChange }: FieldsProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <select
        aria-label="Condition"
        className="field"
        value={c.type}
        onChange={(e) => onChange(newCondition(TYPES.find((t) => t === e.target.value) ?? c.type))}
      >
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {CONDITION_TEXT[t]}
          </option>
        ))}
      </select>
      {c.type === 'time' && (
        <>
          <input type="time" required aria-label="From" className="field" value={c.from} onChange={(e) => onChange({ ...c, from: e.target.value })} />
          and
          <input type="time" required aria-label="To" className="field" value={c.to} onChange={(e) => onChange({ ...c, to: e.target.value })} />
          <Days days={c.days} onChange={(days) => onChange({ ...c, days })} />
        </>
      )}
      {c.type === 'app-running' && <ProgramField name={c.name} onChange={(name) => onChange({ ...c, name })} />}
      {c.type === 'cpu-above' && (
        <NumberField label="Percent" value={c.percent} max={100} unit="%" onChange={(percent) => onChange({ ...c, percent })} />
      )}
      {c.type === 'idle' && (
        <NumberField label="Minutes" value={c.minutes} max={240} unit="minutes" onChange={(minutes) => onChange({ ...c, minutes })} />
      )}
    </div>
  );
}

type NumberProps = { label: string; value: number; max: number; unit: string; onChange: (value: number) => void };

function NumberField({ label, value, max, unit, onChange }: NumberProps) {
  return (
    <>
      <input
        type="number"
        required
        min={1}
        max={max}
        aria-label={label}
        className="field w-20 tabular-nums"
        defaultValue={value}
        onChange={(e) => onChange(e.target.valueAsNumber || 0)}
      />
      {unit}
    </>
  );
}

const WEEK = [1, 2, 3, 4, 5, 6, 0];

function Days({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  const toggle = (day: number) => onChange(days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);
  return (
    <fieldset className="flex w-full flex-wrap items-center gap-x-1.5 gap-y-2">
      <legend className="sr-only">Days</legend>
      {WEEK.map((day) => (
        <label
          key={day}
          className="rounded-control border border-muted bg-card px-2 py-0.5 text-small has-checked:bg-ink has-checked:font-semibold has-checked:text-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
        >
          <input type="checkbox" className="sr-only" aria-label={DAYS[day]} checked={days.includes(day)} onChange={() => toggle(day)} />
          {DAYS[day]?.slice(0, 3)}
        </label>
      ))}
      <span className="ml-1 text-small text-muted">{days.length === 0 ? 'Every day' : ''}</span>
    </fieldset>
  );
}

function ProgramField({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const { api } = useStore();
  const list = useId();
  const [apps, setApps] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let wanted = true;
    void api.listApps().then((result) => {
      if (!wanted) return;
      if (result.ok) setApps(result.value);
      else setError(result.error);
    });
    return () => {
      wanted = false;
    };
  }, [api]);

  return (
    <>
      <input
        className="field w-60"
        aria-label="Program"
        list={list}
        required
        maxLength={120}
        placeholder="Choose or type a name"
        value={name}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={list}>
        {apps.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <ErrorText>{error && `${error} You can still type a name.`}</ErrorText>
    </>
  );
}
