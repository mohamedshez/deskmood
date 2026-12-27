'use client';

import { useAppState, useHistory, useNow } from '../../lib/app';
import { clock, percent } from '../../lib/format';
import { mainFigures } from './system-face';

export function HudFace() {
  const { settings } = useAppState();
  const { time, suffix } = clock(new Date(useNow(1000)), settings.clock24h);
  const now = useHistory().at(-1);
  return (
    <div className="flex size-full items-center justify-between px-3.5 text-[0.78125rem] whitespace-nowrap">
      <p className="text-body font-extrabold">
        {time}
        {suffix && <span className="ml-0.5 text-[0.78125rem] font-semibold">{suffix}</span>}
      </p>
      {mainFigures(now).map(({ label, value }) => (
        <p key={label}>
          {label} <span className="inline-block min-w-8 text-right font-bold">{value === null ? 'n/a' : percent(value)}</span>
        </p>
      ))}
    </div>
  );
}
