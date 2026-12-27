'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Rule } from '@deskmood/core';
import { useAppState, useSave, useStore } from '../../lib/app';
import { ruleSentence } from '../../lib/describe';
import { done, putBack } from '../../lib/put-back';
import { exampleRules, move, newRule } from '../../lib/rules';
import { Button, ErrorText, IconButton, PageTitle } from '../controls';
import { RuleEditor } from '../rule-editor';
import { useUndo } from '../undo';

export function Rules() {
  const { settings, platform } = useAppState();
  const { rules } = settings;
  const [editing, setEditing] = useState<Rule | null>(null);
  const examples = exampleRules(platform).filter((e) => rules.every((r) => r.name !== e.name));

  return (
    <div className="page">
      <PageTitle note="Rules change things for you while something is true, and put them back afterwards.">Rules</PageTitle>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p className="max-w-[58ch]">
          When several rules want to change the look, the one highest in the list wins. Hiding widgets and muting sounds add up.
        </p>
        <Button kind={rules.length ? 'plain' : 'main'} onClick={() => setEditing(newRule())}>
          <Plus size={16} aria-hidden />
          Make a rule
        </Button>
      </div>

      {rules.length === 0 ? (
        <p className="border-y border-line py-8 text-muted">No rules yet. Make one, or start from an example below.</p>
      ) : (
        <ol className="border-b border-line">
          {rules.map((rule, i) => (
            <RuleRow key={rule.id} rule={rule} index={i} onEdit={() => setEditing(rule)} />
          ))}
        </ol>
      )}

      {examples.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-2 text-lead font-bold">Ready-made examples</h2>
          <ul>
            {examples.map((rule) => (
              <Example key={rule.name} rule={rule} />
            ))}
          </ul>
        </section>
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
    <li className="flex flex-wrap items-start gap-x-5 gap-y-2 border-t border-line py-4">
      <span aria-hidden className="w-5 text-lead font-bold text-muted tabular-nums">
        {index + 1}
      </span>
      <div className="min-w-60 flex-1">
        <p className="text-lead leading-snug font-bold">
          {rule.name}
          {active && <span className="ml-3 text-small font-semibold text-good">In effect now</span>}
        </p>
        <p className="max-w-[62ch] text-muted">{ruleSentence(rule, customLooks)}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="flex items-center gap-0.5">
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

function Example({ rule }: { rule: Rule }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  return (
    <li className="flex items-start justify-between gap-6 border-t border-line py-3">
      <div>
        <p className="font-semibold">{rule.name}</p>
        <p className="text-muted">{ruleSentence(rule, settings.customLooks)}</p>
        <ErrorText>{error}</ErrorText>
      </div>
      <Button aria-label={`Add ${rule.name}`} onClick={() => void save({ rules: [...settings.rules, rule] })}>
        Add
      </Button>
    </li>
  );
}
