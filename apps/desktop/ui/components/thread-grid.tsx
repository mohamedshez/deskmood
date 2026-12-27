'use client';

import { useState } from 'react';
import { useHistory } from '../lib/app';
import { percent } from '../lib/format';
import { busiestThread, rangeText } from '../lib/hardware';

/** Few threads get wide cells, a hundred or more still fit on a small window. */
const cellWidth = (count: number) => (count <= 16 ? '2.5rem' : count <= 48 ? '1.75rem' : '1.125rem');

/** How busy each thread is now. Point at one, or use the arrow keys, to read it. */
export function ThreadGrid({ percents }: { percents: readonly number[] }) {
  const history = useHistory();
  const [picked, setPicked] = useState<number | null>(null);
  // Kept as it was when the thread was picked, so that a screen reader does not announce every new reading.
  const [said, setSaid] = useState<string | null>(null);
  const busiest = busiestThread(percents);
  if (!busiest) return null;

  const text = (thread: number) => {
    const load = percents[thread - 1];
    const extremes = rangeText(history, (s) => s.cpu.threadPercents[thread - 1] ?? null, percent);
    return `Thread ${thread}: ${load === undefined ? 'not reported' : percent(load)}. ${extremes ?? ''}`;
  };
  const pick = (thread: number) => {
    setPicked(thread);
    setSaid(text(thread));
  };
  const leave = () => {
    setPicked(null);
    setSaid(null);
  };

  return (
    <div>
      <h3 className="font-semibold">Load of each thread</h3>
      <p className="min-h-5 text-small text-muted tabular-nums">
        {picked === null ? `Busiest now: thread ${busiest.thread}, ${percent(busiest.percent)}` : text(picked)}
      </p>
      <div
        className="relative mt-3 outline-offset-4 outline-ink has-[:focus-visible]:outline-2"
        // While the slider has the focus, the thread stays picked and its text stays fixed.
        onPointerLeave={(e) => !e.currentTarget.contains(document.activeElement) && leave()}
      >
        <div
          aria-hidden
          className="grid gap-1"
          style={{
            gridTemplateColumns: `repeat(auto-fit, minmax(${cellWidth(percents.length)}, 1fr))`,
            maxWidth: `${percents.length * 4}rem`,
          }}
        >
          {percents.map((load, i) => (
            <div
              key={i}
              className={`flex h-10 items-end overflow-hidden rounded-[4px] bg-panel ${picked === i + 1 ? 'outline-2 outline-ink' : ''}`}
              onPointerEnter={() => pick(i + 1)}
            >
              <div className="w-full bg-accent" style={{ height: `${Math.min(100, Math.max(0, load))}%` }} />
            </div>
          ))}
        </div>
        <input
          type="range"
          aria-label="Threads of the processor"
          aria-valuetext={said ?? text(picked ?? 1)}
          className="pointer-events-none absolute inset-0 size-full appearance-none opacity-0"
          min={1}
          max={percents.length}
          step={1}
          value={picked ?? 1}
          onChange={(e) => pick(e.target.valueAsNumber)}
          onFocus={() => pick(picked ?? 1)}
          onBlur={leave}
        />
      </div>
    </div>
  );
}
