'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Search, Sun, type LucideIcon } from 'lucide-react';
import type { Settings } from '@deskmood/core';
import { useAppState, useSave } from '../lib/app';
import { CommandPalette } from './command-palette';
import { ErrorText } from './controls';

const THEMES: readonly { value: Settings['theme']; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Use the light theme', icon: Sun },
  { value: 'dark', label: 'Use the dark theme', icon: Moon },
  { value: 'system', label: 'Match the system theme', icon: Monitor },
];

/** Finding things and the window's own theme, in reach on every page. */
export function TopBar() {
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
    <div className={`flex-none px-4 py-3 md:px-8 ${mac ? 'drag' : ''}`}>
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setFinding(true)}
          aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
          className="no-drag flex min-h-9 w-full max-w-80 items-center gap-2 rounded-control border border-line bg-card px-3 text-muted hover:border-muted hover:text-ink"
        >
          <Search size={16} aria-hidden className="flex-none" />
          <span className="truncate">Find a page, look or action</span>
          <kbd className="ml-auto flex-none font-sans text-small">{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <div role="group" aria-label="Theme of this window" className="no-drag flex flex-none gap-0.5 rounded-control border border-line bg-card p-0.5">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={settings.theme === value}
              onClick={() => void save({ theme: value })}
              className="inline-flex size-8 items-center justify-center rounded-[6px] text-muted hover:text-ink aria-pressed:bg-ink aria-pressed:text-paper"
            >
              <Icon size={16} aria-hidden />
            </button>
          ))}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {finding && <CommandPalette onClose={() => setFinding(false)} />}
    </div>
  );
}
