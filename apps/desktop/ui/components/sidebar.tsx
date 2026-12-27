'use client';

import { AppWindow, Activity, House, Palette, Settings, Volume2, Workflow, type LucideIcon } from 'lucide-react';
import { BRAND, DEFAULT_LOOK } from '@deskmood/core';
import { useAppState, useSave } from '../lib/app';
import { VIEW_GROUPS, VIEW_TEXT, type View } from '../lib/views';
import { ErrorText } from './controls';
import { LookCanvas } from './look-canvas';

const ICONS: Record<View, LucideIcon> = {
  home: House,
  looks: Palette,
  widgets: AppWindow,
  sounds: Volume2,
  monitor: Activity,
  rules: Workflow,
  settings: Settings,
};

export function Sidebar({ view }: { view: View }) {
  const { settings, platform, version } = useAppState();
  const { save, error } = useSave();

  return (
    <div className="flex flex-col border-line bg-card px-3 pb-4 max-md:border-b md:overflow-y-auto md:border-r">
      {/* On a Mac the window's own buttons sit here, and the space around them moves the window. */}
      <div className={platform === 'macos' ? 'drag h-11 flex-none' : 'h-4 flex-none'} />
      <p className="display flex items-center gap-2.5 px-2 text-[1.25rem] leading-none">
        <span aria-hidden className="block size-8 flex-none overflow-hidden rounded-control">
          <LookCanvas look={DEFAULT_LOOK} className="size-full" />
        </span>
        {BRAND.name}
      </p>

      <nav aria-label="Pages" className="mt-5 flex flex-wrap gap-x-1 md:flex-col md:gap-y-4">
        {VIEW_GROUPS.map(({ title, views }) => (
          <div key={title ?? 'first'}>
            {title && <p className="mb-1 px-3 text-small text-muted max-md:hidden">{title}</p>}
            <ul className="flex flex-wrap gap-0.5 md:flex-col">
              {views.map((v) => {
                const Icon = ICONS[v];
                return (
                  <li key={v}>
                    <a
                      href={`#${v}`}
                      aria-current={v === view ? 'page' : undefined}
                      className="relative flex items-center gap-3 rounded-control px-3 py-2 text-muted hover:bg-panel hover:text-ink aria-[current=page]:bg-panel aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-1 aria-[current=page]:before:rounded-control aria-[current=page]:before:bg-accent"
                    >
                      <Icon size={18} aria-hidden className="flex-none" />
                      {VIEW_TEXT[v]}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 pt-6 md:mt-auto">
        <label className="flex items-center justify-between gap-1 rounded-control border border-line px-3 py-2.5 text-[0.875rem] font-semibold whitespace-nowrap">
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
        <p className="px-3 text-small text-muted">Version {version}</p>
      </div>
    </div>
  );
}
