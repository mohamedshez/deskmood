'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { BRAND } from '@deskmood/core';
import { useAppState, useSave } from '../lib/app';
import { VIEWS, VIEW_TEXT, type View } from '../lib/views';
import { CommandPalette } from './command-palette';
import { ErrorText } from './controls';

export function Sidebar({ view }: { view: View }) {
  const { settings, platform } = useAppState();
  const { save, error } = useSave();
  const [finding, setFinding] = useState(false);
  const mac = platform === 'macos';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(mac ? e.metaKey : e.ctrlKey)) return;
      e.preventDefault();
      if (!document.querySelector('dialog[open]')) setFinding(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mac]);

  return (
    <div className={`flex flex-col border-line bg-panel px-3 pb-5 max-md:border-b md:overflow-y-auto md:border-r ${mac ? 'pt-12' : 'pt-6'}`}>
      <p className="display px-3 text-[1.375rem] leading-none">{BRAND.name}</p>

      <nav aria-label="Pages" className="mt-6">
        <ul className="flex flex-wrap md:flex-col">
          {VIEWS.map((v) => (
            <li key={v}>
              <a
                href={`#${v}`}
                aria-current={v === view ? 'page' : undefined}
                className="relative block px-3 py-1.5 text-muted hover:text-ink aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:bg-accent max-md:aria-[current=page]:before:inset-x-3 max-md:aria-[current=page]:before:bottom-0 max-md:aria-[current=page]:before:h-1 md:aria-[current=page]:before:inset-y-1.5 md:aria-[current=page]:before:-left-3 md:aria-[current=page]:before:w-1.5"
              >
                {VIEW_TEXT[v]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-4 px-3 pt-6 md:mt-auto">
        <button
          type="button"
          onClick={() => setFinding(true)}
          aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
          className="flex w-full items-center gap-2 text-muted hover:text-ink"
        >
          <Search size={16} aria-hidden />
          Find
          <kbd className="ml-auto font-sans text-small">{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <label className="flex items-center justify-between gap-1 border-t border-line pt-4 text-[0.875rem] font-semibold whitespace-nowrap">
          Pause everything
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={settings.paused}
            onChange={(e) => void save({ paused: e.target.checked })}
          />
        </label>
        <ErrorText>{error}</ErrorText>
      </div>
      {finding && <CommandPalette onClose={() => setFinding(false)} />}
    </div>
  );
}
