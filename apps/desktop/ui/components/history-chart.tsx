'use client';

import { useState } from 'react';
import type { Snapshot } from '@deskmood/core';
import { useHistory } from '../lib/app';
import { NOT_REPORTED } from '../lib/format';
import { HISTORY_SECONDS, segments, snapshotAt, type Point } from '../lib/history';

type Props = {
  title: string;
  detail?: string;
  read: (s: Snapshot) => number | null;
  /** The figure at the top of the chart. */
  max: number;
  show: (value: number) => string;
};

const path = (line: Point[]) => line.map((p, i) => `${i ? 'L' : 'M'}${p.x * 100} ${(1 - p.y) * 100}`).join('');
const area = (line: Point[]) => `${path(line)}L${(line.at(-1)?.x ?? 0) * 100} 100L${(line[0]?.x ?? 0) * 100} 100Z`;

/** One reading over the last two minutes. Point at it, or use the arrow keys, to read a moment. */
export function HistoryChart({ title, detail, read, max, show }: Props) {
  const history = useHistory();
  const [secondsAgo, setSecondsAgo] = useState<number | null>(null);
  const latest = history.at(-1);
  const now = latest ? read(latest) : null;
  const never = history.every((s) => read(s) === null);

  const picked = secondsAgo === null || !latest ? undefined : snapshotAt(history, latest.at - secondsAgo * 1000);
  const pickedAgo = picked && latest ? Math.round((latest.at - picked.at) / 1000) : 0;
  const pickedValue = picked ? read(picked) : null;
  const pickedText = `${pickedValue === null ? 'Not reported' : show(pickedValue)}, ${pickedAgo === 0 ? 'now' : `${pickedAgo} s ago`}`;
  const lines = segments(history, read, max);

  return (
    <section className="min-w-0">
      <h2 className="text-lead font-bold">{title}</h2>
      <p className="min-h-5 truncate text-small text-muted">{detail}</p>
      {never ? (
        <p className="mt-2 border-t border-line pt-3">{NOT_REPORTED}</p>
      ) : (
        <>
          <p className="mt-1 text-figure font-semibold tabular-nums">{now === null ? <span className="text-body">Not reported</span> : show(now)}</p>
          <div className="relative mt-3 h-24 outline-offset-4 outline-ink has-[:focus-visible]:outline-2">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              {[0, 50, 100].map((y) => (
                <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-line" vectorEffect="non-scaling-stroke" />
              ))}
              {lines.map((line) => (
                <g key={line[0]?.x}>
                  <path d={area(line)} className="fill-accent" opacity="0.12" />
                  <path
                    d={path(line)}
                    fill="none"
                    className="stroke-accent"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))}
            </svg>
            {picked && (
              <div className="absolute inset-y-0 w-px bg-ink" style={{ left: `${(1 - pickedAgo / HISTORY_SECONDS) * 100}%` }}>
                {pickedValue !== null && <Dot y={pickedValue / max} />}
              </div>
            )}
            {!picked && now !== null && (
              <div className="absolute inset-y-0 right-0">
                <Dot y={now / max} />
              </div>
            )}
            {/* A real range control, so the chart can be read with a pointer, the arrow keys or a screen reader. */}
            <input
              type="range"
              aria-label={`${title}, moments in the last two minutes`}
              aria-valuetext={picked ? pickedText : now === null ? 'Not reported' : `${show(now)}, now`}
              className="absolute inset-0 size-full cursor-crosshair appearance-none bg-transparent opacity-0"
              min={0}
              max={HISTORY_SECONDS}
              step={2}
              value={HISTORY_SECONDS - (secondsAgo ?? 0)}
              onChange={(e) => setSecondsAgo(HISTORY_SECONDS - e.target.valueAsNumber)}
              onFocus={(e) => e.target.matches(':focus-visible') && setSecondsAgo((s) => s ?? 0)}
              onBlur={() => setSecondsAgo(null)}
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setSecondsAgo(HISTORY_SECONDS * (1 - (e.clientX - box.left) / box.width));
              }}
              onPointerLeave={() => setSecondsAgo(null)}
            />
          </div>
          <div className="mt-1.5 flex justify-between gap-3 text-small text-muted tabular-nums" aria-hidden>
            {picked ? (
              <span className="font-semibold text-ink">{pickedText}</span>
            ) : (
              <span>2 minutes ago</span>
            )}
            <span>Top line: {show(max)}</span>
          </div>
        </>
      )}
    </section>
  );
}

const Dot = ({ y }: { y: number }) => (
  <span
    className="absolute left-0 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent ring-2 ring-paper"
    style={{ bottom: `${Math.min(1, Math.max(0, y)) * 100}%` }}
  />
);
