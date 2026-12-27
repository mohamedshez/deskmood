import type { Snapshot } from '@deskmood/core';

export const HISTORY_SECONDS = 120;

/** Keeps the last two minutes, oldest first. */
export function addSnapshot(history: readonly Snapshot[], snapshot: Snapshot): readonly Snapshot[] {
  const oldest = snapshot.at - HISTORY_SECONDS * 1000;
  return [...history.filter((s) => s.at >= oldest && s.at < snapshot.at), snapshot];
}

/** The snapshot closest to a moment, or undefined when there are none. */
export function snapshotAt(history: readonly Snapshot[], at: number): Snapshot | undefined {
  let best = history[0];
  for (const s of history) if (best && Math.abs(s.at - at) < Math.abs(best.at - at)) best = s;
  return best;
}

export type Point = { x: number; y: number };

/** Turns readings into line segments from 0 to 1. A missing reading breaks the line instead of dropping to zero. */
export function segments(
  history: readonly Snapshot[],
  read: (s: Snapshot) => number | null,
  max: number,
): Point[][] {
  const end = history.at(-1)?.at ?? 0;
  const lines: Point[][] = [];
  let line: Point[] = [];
  for (const s of history) {
    const value = read(s);
    if (value === null) {
      if (line.length) lines.push(line);
      line = [];
    } else {
      line.push({ x: 1 - (end - s.at) / (HISTORY_SECONDS * 1000), y: Math.min(1, Math.max(0, value / max)) });
    }
  }
  if (line.length) lines.push(line);
  return lines;
}

/** The next round number at or above a value: 1, 2 or 5 times a power of ten. */
export function niceMax(value: number, least: number): number {
  const target = Math.max(value, least);
  const power = 10 ** Math.floor(Math.log10(target));
  return ([1, 2, 5, 10].find((step) => step * power >= target) ?? 10) * power;
}
