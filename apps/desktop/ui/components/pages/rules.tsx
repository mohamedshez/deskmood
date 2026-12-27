'use client';

import { useState } from 'react';
import { AppWindow, ArrowDown, ArrowUp, BatteryMedium, Clock, Cpu, Hourglass, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react';
import type { Condition, Rule } from '@deskmood/core';
import { useAppState, useSave, useStore } from '../../lib/app';
import { ruleSentence } from '../../lib/describe';
import { done, putBack } from '../../lib/put-back';
import { exampleRules, move, newRule } from '../../lib/rules';
import { Button, ErrorText, IconButton, PageTitle, Section } from '../controls';
import { RuleEditor } from '../rule-editor';
import { useUndo } from '../undo';

const ICON: Record<Condition['type'], LucideIcon> = {
  time: Clock,
  'app-running': AppWindow,
  'on-battery': BatteryMedium,
  'cpu-above': Cpu,
  idle: Hourglass,
};

export function Rules() {
  const { settings, platform } = useAppState();
  const { rules } = settings;
  const [editing, setEditing] = useState<Rule | null>(null);
  const examples = exampleRules(platform).filter((e) => rules.every((r) => r.name !== e.name));

  return (
    <div className="page">
      <div className="flex flex-wrap items-start justify-between gap-x-8 max-sm:mb-6">
        <PageTitle note="Rules change things for you while something is true, and put them back afterwards.">Rules</PageTitle>
        <Button kind="main" onClick={() => setEditing(newRule())}>
          <Plus size={16} aria-hidden />
          Make a rule
        </Button>
      </div>

      {rules.length === 0 ? (
        <p className="rounded-card border border-line bg-card p-5 text-muted">No rules yet. Make one, or start from an example below.</p>
      ) : (
        <ol className="space-y-4">
          {rules.map((rule, i) => (
            <RuleRow key={rule.id} rule={rule} index={i} onEdit={() => setEditing(rule)} />
          ))}
        </ol>
      )}
      <p className="mt-3 mb-6 max-w-[70ch] text-small text-muted">
        When several rules want to change the look, the one highest in the list wins. Hiding widgets and muting sounds add up.
      </p>

      {examples.length > 0 && (
        <Section title="Ready-made examples">
          <ul className="divide-y divide-line">
            {examples.map((rule) => (
              <Example key={rule.name} rule={rule} />
            ))}
          </ul>
        </Section>
      )}
      {editing && <RuleEditor key={editing.id} start={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RuleRow({ rule, index, onEdit }: { rule: Rule; index: number; onEdit: () => void }) {
  const { settings, effects } = useAppState();
  const { save, error } = useSave();
  const store = useStore();
  const offerUndo = useUndo();
  const { rules, customLooks } = settings;
  const active = effects.activeRules.some((r) => r.id === rule.id);

  async function remove() {
    const result = await save({ rules: rules.filter((r) => r.id !== rule.id) });
    // Other changes may be saved before the undo, so it adds the rule to what is there by then.
    const undo = async () => {
      const now = store.getState()?.settings.rules;
      return !now || now.some((r) => r.id === rule.id) ? done : store.save({ rules: putBack(now, rule, index) });
    };
    if (result.ok) offerUndo({ text: `“${rule.name}” was deleted.`, undo });
  }

  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card border bg-card p-5 ${active ? 'border-good' : 'border-line'}`}>
      <span aria-hidden className="w-3 font-bold text-muted tabular-nums">
        {index + 1}
      </span>
      <TriggerIcon rule={rule} />
      <div className="min-w-52 flex-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lead leading-snug font-bold">
          {rule.name}
          {active && (
            <span className="inline-flex items-center gap-1.5 text-small font-semibold text-good">
              <span aria-hidden className="size-2 rounded-full bg-good" />
              In effect now
            </span>
          )}
        </p>
        <p className="mt-0.5 max-w-[62ch] text-muted">{ruleSentence(rule, customLooks)}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="ml-auto flex items-center gap-0.5">
        <IconButton label={`Move ${rule.name} up`} disabled={index === 0} onClick={() => void save({ rules: move(rules, index, index - 1) })}>
          <ArrowUp size={17} aria-hidden />
        </IconButton>
        <IconButton
          label={`Move ${rule.name} down`}
          disabled={index === rules.length - 1}
          onClick={() => void save({ rules: move(rules, index, index + 1) })}
        >
          <ArrowDown size={17} aria-hidden />
        </IconButton>
        <IconButton label={`Edit ${rule.name}`} onClick={onEdit}>
          <Pencil size={16} aria-hidden />
        </IconButton>
        <IconButton label={`Delete ${rule.name}`} onClick={() => void remove()}>
          <Trash2 size={16} aria-hidden />
        </IconButton>
        <input
          type="checkbox"
          role="switch"
          aria-label={`Use ${rule.name}`}
          className="switch ml-3"
          checked={rule.enabled}
          onChange={(e) => void save({ rules: rules.with(index, { ...rule, enabled: e.target.checked }) })}
        />
      </div>
    </li>
  );
}

/** Shows what the rule waits for. With several conditions it is the first one. */
function TriggerIcon({ rule }: { rule: Rule }) {
  const Icon = ICON[rule.when[0]?.type ?? 'time'];
  return (
    <span className="flex size-10 flex-none items-center justify-center rounded-control bg-panel">
      <Icon size={19} aria-hidden />
    </span>
  );
}

function Example({ rule }: { rule: Rule }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  return (
    <li className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
      <TriggerIcon rule={rule} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{rule.name}</p>
        <p className="text-small text-muted">{ruleSentence(rule, settings.customLooks)}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <Button aria-label={`Add ${rule.name}`} onClick={() => void save({ rules: [...settings.rules, rule] })}>
        Add
      </Button>
    </li>
  );
}
