'use client';

import { useState, type ReactNode } from 'react';
import type { Look } from '@deskmood/core';
import { accentStyle } from '../lib/accent';
import { WIDGET_SIZE, widgetPaint } from '../lib/widget-paint';
import { Choice } from './controls';
import { LookCanvas } from './look-canvas';
import { ClockFace } from './widgets/clock-face';
import { SystemFace } from './widgets/system-face';

const SAMPLES = [
  { value: 'panel', label: 'Panel' },
  { value: 'widgets', label: 'Widgets' },
  { value: 'reminder', label: 'Reminder' },
] as const;
type Sample = (typeof SAMPLES)[number]['value'];

type Props = {
  look: Look;
  /** The name is the page's h1 on Home. It stays in view whichever sample is chosen. */
  nameAs?: 'h1' | 'p';
  /** Shown under the name in the panel sample. */
  children?: ReactNode;
};

/** The look's artwork with a sample of the app on top. */
export function LivePreview({ look, nameAs: Name = 'p', children }: Props) {
  const [sample, setSample] = useState<Sample>('panel');
  return (
    <div style={accentStyle(look)} className="relative overflow-hidden rounded-card border border-line">
      <LookCanvas look={look} wipe className="absolute inset-0 size-full" />
      <div className="relative flex min-h-80 flex-col items-start justify-between gap-4 p-4">
        <Choice legend="Preview" hideLegend value={sample} options={SAMPLES} onChange={setSample} />
        {sample === 'widgets' && <SampleWidgets look={look} />}
        {sample === 'reminder' && <SampleReminder />}
        <div className="max-w-full min-w-0 rounded-card border border-line bg-card px-5 py-4 sm:max-w-md">
          <Name className={`display leading-none break-words ${sample === 'panel' ? 'text-[clamp(1.75rem,4vw,2.75rem)]' : 'text-lead'}`}>
            {look.name}
          </Name>
          {sample === 'panel' && children}
        </div>
      </div>
    </div>
  );
}

/** The real widget faces with live figures, in this look's colours. */
function SampleWidgets({ look }: { look: Look }) {
  const paint = widgetPaint(look);
  return (
    <div className="flex items-center gap-4 self-center tabular-nums max-sm:[zoom:0.72]">
      {(['clock', 'system'] as const).map((id) => (
        <div key={id} className="relative overflow-hidden outline -outline-offset-1 outline-current/25" style={{ ...WIDGET_SIZE[id], background: paint.base, color: paint.ink }}>
          <div className="absolute inset-y-0 left-0 w-2" style={{ background: paint.band }} />
          <div className="size-full pl-2">{id === 'clock' ? <ClockFace /> : <SystemFace paint={paint} live={false} />}</div>
        </div>
      ))}
    </div>
  );
}

/** The app only plays a sound when a timer ends, so the text says so. */
function SampleReminder() {
  return (
    <div className="w-80 max-w-full self-center rounded-card border border-line bg-card p-4">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">Time for a break</span>
        <span className="text-small text-muted">Example</span>
      </p>
      <div aria-hidden className="my-2.5 h-1.5 rounded-full bg-accent" />
      <p className="text-small text-muted">
        When a real timer ends, you hear a sound if it is on in{' '}
        <a href="#sounds" className="text-ink underline underline-offset-2">
          Sounds
        </a>
        .
      </p>
    </div>
  );
}
