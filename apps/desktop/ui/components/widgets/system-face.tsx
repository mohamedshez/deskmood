'use client';

import type { Snapshot } from '@deskmood/core';
import { useHistory } from '../../lib/app';
import { percent } from '../../lib/format';
import { graphicsPercent } from '../../lib/hardware';
import type { FaceProps } from './widget-face';

export const mainFigures = (now: Snapshot | undefined) => [
  { label: 'Processor', value: now?.cpu.percent ?? null },
  { label: 'Memory', value: now ? (now.memory.usedBytes / now.memory.totalBytes) * 100 : null },
  { label: 'Graphics', value: graphicsPercent(now) },
];

export function SystemFace({ paint }: FaceProps) {
  const now = useHistory().at(-1);
  return (
    <dl className="flex size-full flex-col justify-center gap-3 px-4">
      {mainFigures(now).map(({ label, value }) => (
        <div key={label}>
          <div className="flex items-baseline justify-between text-small font-semibold">
            <dt>{label}</dt>
            <dd>{value === null ? 'Not reported' : percent(value)}</dd>
          </div>
          <div className="relative mt-1 h-1.5">
            <div className="absolute inset-0 opacity-25" style={{ background: paint.ink }} />
            {value !== null && <div className="absolute inset-y-0 left-0" style={{ background: paint.mark, width: percent(value) }} />}
          </div>
        </div>
      ))}
    </dl>
  );
}
