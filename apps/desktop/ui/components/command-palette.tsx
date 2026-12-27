'use client';

import { useEffect, useRef, useState } from 'react';
import { WIDGET_IDS, allLooks, type Result } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../lib/app';
import { WIDGET_TEXT } from '../lib/describe';
import { matching } from '../lib/search';
import { go, VIEWS, VIEW_TEXT } from '../lib/views';
import { ErrorText } from './controls';

type Command = { id: string; group: string; label: string; run: () => Promise<Result> };

const done: Result = { ok: true, value: undefined };

function useCommands(): Command[] {
  const { settings, arranging, original, timer } = useAppState();
  const { api, save } = useStore();
  const page = (view: (typeof VIEWS)[number]) => async () => {
    go(view);
    return done;
  };
  return [
    ...VIEWS.map((v) => ({ id: `page-${v}`, group: 'Page', label: VIEW_TEXT[v], run: page(v) })),
    ...allLooks(settings.customLooks).map((l) => ({
      id: `look-${l.id}`,
      group: 'Look',
      label: `Apply ${l.name}`,
      run: () => api.applyLook(l.id),
    })),
    {
      id: 'pause',
      group: 'Action',
      label: settings.paused ? 'Resume everything' : 'Pause everything',
      run: () => save({ paused: !settings.paused }),
    },
    {
      id: 'arrange',
      group: 'Action',
      label: arranging ? 'Finish moving widgets' : 'Move widgets',
      run: () => api.setArranging(!arranging),
    },
    timer
      ? { id: 'timer', group: 'Action', label: 'Stop the timer', run: () => api.stopTimer() }
      : { id: 'timer', group: 'Action', label: 'Start a 25 minute timer', run: () => api.startTimer(25) },
    ...WIDGET_IDS.map((w) => ({
      id: `widget-${w}`,
      group: 'Action',
      label: `${settings.widgets[w].enabled ? 'Hide' : 'Show'} the ${WIDGET_TEXT[w].name.toLowerCase()} widget`,
      run: () => save({ widgets: { [w]: { enabled: !settings.widgets[w].enabled } } }),
    })),
    ...(original
      ? [{ id: 'original', group: 'Action', label: 'Put my original desktop back', run: () => api.restoreOriginal() }]
      : []),
    { id: 'folder', group: 'Action', label: 'Open the data folder', run: () => api.openDataFolder() },
  ];
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState(0);
  const { run, error, busy } = useRun();
  const found = matching(useCommands(), text);
  const active = found[Math.min(chosen, found.length - 1)];

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (active) document.getElementById(active.id)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  async function start(command: Command | undefined) {
    if (!command || busy) return;
    const result = await run(command.run);
    if (result.ok) onClose();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = found.length - 1;
    const next = { ArrowDown: chosen >= last ? 0 : chosen + 1, ArrowUp: chosen <= 0 ? last : chosen - 1 }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      setChosen(Math.max(0, next));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void start(active);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-label="Find a page, look or action"
      // React does not list this attribute yet, but passes it through.
      {...{ closedby: 'any' }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="mt-[12vh] w-[34rem] max-w-[calc(100vw-3rem)] rounded-card border border-muted bg-card overflow-hidden"
    >
      <input
        autoFocus
        role="combobox"
        aria-expanded
        aria-controls="found-commands"
        aria-activedescendant={active?.id}
        aria-label="Find a page, look or action"
        placeholder="Find a page, look or action"
        className="w-full border-b border-line bg-transparent px-5 py-4 text-lead -outline-offset-2 placeholder:text-muted"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setChosen(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul id="found-commands" role="listbox" aria-label="Results" className="max-h-[min(24rem,50vh)] overflow-y-auto py-2">
        {found.map((c) => (
          <li
            key={c.id}
            id={c.id}
            role="option"
            aria-selected={c === active}
            onClick={() => void start(c)}
            className="flex cursor-pointer justify-between gap-4 px-5 py-1.5 not-aria-selected:hover:bg-panel aria-selected:bg-accent aria-selected:text-accent-ink"
          >
            {c.label}
            <span className={c === active ? '' : 'text-muted'}>{c.group}</span>
          </li>
        ))}
      </ul>
      <div className="px-5 pb-3 empty:hidden" aria-live="polite">
        {found.length === 0 && <p className="text-muted">Nothing matches “{text}”.</p>}
        <ErrorText>{error}</ErrorText>
      </div>
    </dialog>
  );
}
