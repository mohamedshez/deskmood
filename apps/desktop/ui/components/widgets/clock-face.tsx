'use client';

import { useAppState, useNow } from '../../lib/app';
import { clock, longDate } from '../../lib/format';

export function ClockFace() {
  const { settings } = useAppState();
  const now = new Date(useNow(1000));
  const { time, suffix } = clock(now, settings.clock24h);
  return (
    <div className="flex size-full flex-col justify-center px-4">
      <p className="text-[3.5rem] leading-none font-extrabold tracking-tight [font-stretch:112%]">
        {time}
        {suffix && <span className="ml-1.5 text-lead font-semibold tracking-normal [font-stretch:100%]">{suffix}</span>}
      </p>
      <p className="mt-2 text-body font-medium">{longDate(now)}</p>
    </div>
  );
}
