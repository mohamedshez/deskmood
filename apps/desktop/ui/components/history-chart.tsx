'use client';

import { useState } from 'react';
import type { Snapshot } from '@deskmood/core';
import { useHistory } from '../lib/app';
import { NOT_REPORTED } from '../lib/format';
import { HISTORY_SECONDS, segments, snapshotAt, type Point } from '../lib/history';

type Props = {
  title: string;
  /** Two when the chart is a card of its own, three inside a part with its own heading. */
  level?: 2 | 3;
  className?: string;
  detail?: string;
  read: (s: Snapshot) => number | null;
  /** The figure at the top of the chart. */
  max: number;
  show: (value: number) => string;
};

const path = (line: Point[]) => line.map((p, i) => `${i ? 'L' : 'M'}${p.x * 100} ${(1 - p.y) * 100}`).join('');
const area = (line: Point[]) => `${path(line)}L${(line.at(-1)?.x ?? 0) * 100} 100L${(line[0]?.x ?? 0) * 100} 100Z`;

/** One reading over the last two minutes. Point at it, or use the arrow keys, to read a moment. */
export function HistoryChart({ title, level = 2, className = '', detail, read, max, show }: Props) {
  const history = useHistory();
  const Heading = `h${level}` as const;
  const [secondsAgo, setSecondsAgo] = useState<number | null>(null);
  // What a screen reader hears. It stays as it was when the moment was picked, so new readings are not announced.
  const [said, setSaid] = useState<string | null>(null);
  const latest = history.at(-1);
  const now = latest ? read(latest) : null;
  const never = history.every((s) => read(s) === null);

  const moment = (ago: number) => {
    const at = latest && snapshotAt(history, latest.at - ago * 1000);
    if (!at) return undefined;
    const value = read(at);
    const age = Math.round((latest.at - at.at) / 1000);
    return { value, age, text: `${value === null ? 'Not reported' : show(value)}, ${age === 0 ? 'now' : `${age} s ago`}` };
  };
  const pick = (ago: number) => {
    setSecondsAgo(ago);
    setSaid(moment(ago)?.text ?? null);
  };
  const leave = () => {
    setSecondsAgo(null);
    setSaid(null);
  };
  /** The slider has the focus, or keeps it while the pointer leaves. Only the keyboard leaves the mark on the chart. */
  const hold = (ago: number | null) => {
    setSecondsAgo(ago);
    setSaid(moment(ago ?? 0)?.text ?? null);
  };
  const picked = secondsAgo === null ? undefined : moment(secondsAgo);
  const lines = segments(history, read, max);

  return (
    <section className={`min-w-0 ${level === 2 ? 'self-stretch rounded-card border border-line bg-card p-5' : ''} ${className}`}>
      <Heading className={level === 2 ? 'text-lead font-bold' : 'font-semibold'}>{title}</Heading>
      <p className="min-h-5 text-small text-muted tabular-nums">{detail}</p>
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
              <div className="absolute inset-y-0 w-px bg-ink" style={{ left: `${(1 - picked.age / HISTORY_SECONDS) * 100}%` }}>
                {picked.value !== null && <Dot y={picked.value / max} />}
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
              aria-valuetext={said ?? (now === null ? 'Not reported' : `${show(now)}, now`)}
              className="absolute inset-0 size-full cursor-crosshair appearance-none bg-transparent opacity-0"
              min={0}
              max={HISTORY_SECONDS}
              step={2}
              value={HISTORY_SECONDS - (secondsAgo ?? 0)}
              onChange={(e) => pick(HISTORY_SECONDS - e.target.valueAsNumber)}
              onFocus={(e) => hold(e.target.matches(':focus-visible') ? (secondsAgo ?? 0) : secondsAgo)}
              onBlur={leave}
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                setSecondsAgo(HISTORY_SECONDS * (1 - (e.clientX - box.left) / box.width));
              }}
              onPointerLeave={({ currentTarget: slider }) => {
                if (slider.matches(':focus')) hold(slider.matches(':focus-visible') ? secondsAgo : null);
                else leave();
              }}
            />
          </div>
          <div className="mt-1.5 flex justify-between gap-3 text-small text-muted tabular-nums" aria-hidden>
            {picked ? (
              <span className="font-semibold text-ink">{picked.text}</span>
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
    className="absolute left-0 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-accent ring-2 ring-card"
    style={{ bottom: `${Math.min(1, Math.max(0, y)) * 100}%` }}
  />
);
