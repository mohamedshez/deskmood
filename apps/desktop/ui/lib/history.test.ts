import { expect, test } from 'vitest';
import type { Snapshot } from '@deskmood/core';
import { exampleHardware } from './preview-hardware';
import { addSnapshot, niceMax, segments, snapshotAt } from './history';

const at = (seconds: number, percent: number | null = 50): Snapshot => ({
  at: seconds * 1000,
  cpu: { ...exampleHardware('virtual', 'windows', () => 0).cpu, percent },
  memory: { usedBytes: 1, totalBytes: 2 },
  gpus: [],
  disks: [],
  network: { downBytesPerSecond: null, upBytesPerSecond: null },
  battery: null,
  uptimeSeconds: 0,
});
const cpu = (s: Snapshot) => s.cpu.percent;

test('only the last two minutes are kept', () => {
  let history: readonly Snapshot[] = [];
  for (let s = 0; s <= 300; s += 2) history = addSnapshot(history, at(s));
  expect(history[0]?.at).toBe(180_000);
  expect(history.at(-1)?.at).toBe(300_000);
});

test('a clock set back does not leave readings from the future', () => {
  const history = addSnapshot([at(100), at(102)], at(50));
  expect(history.map((s) => s.at)).toEqual([50_000]);
});

test('a missing reading breaks the line and is never drawn as zero', () => {
  const lines = segments([at(0, 10), at(2, null), at(4, 20), at(6, 30)], cpu, 100);
  expect(lines.map((l) => l.map((p) => p.y))).toEqual([[0.1], [0.2, 0.3]]);
  expect(lines[1]?.[1]?.x).toBe(1);
  expect(segments([at(0, null)], cpu, 100)).toEqual([]);
});

test('the closest reading is found', () => {
  expect(snapshotAt([at(0), at(2), at(4)], 2900)?.at).toBe(2000);
  expect(snapshotAt([], 0)).toBeUndefined();
});

test('scales end on a round number', () => {
  expect(niceMax(3_400_000, 1_000_000)).toBe(5_000_000);
  expect(niceMax(0, 1_000_000)).toBe(1_000_000);
  expect(niceMax(7, 1)).toBe(10);
});
