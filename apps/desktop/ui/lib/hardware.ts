import type { Graphics, Platform, Processor, Snapshot } from '@deskmood/core';
import { join } from './describe';
import { memorySize } from './format';

/** What the Monitor page says about the processor and the graphics cards. */

export type Read = (s: Snapshot) => number | null;

/** The name the system gives, without trademark signs and the spaces some makers pad it with. */
export const hardwareName = (model: string, otherwise: string): string =>
  model.replace(/\((?:r|tm|c)\)|[®™©]/gi, ' ').replace(/\s+/g, ' ').trim() || otherwise;

export const speed = (mhz: number): string => `${(mhz / 1000).toFixed(2)} GHz`;
export const degrees = (celsius: number): string => `${Math.round(celsius)} °C`;
export const turns = (rpm: number): string => `${Math.round(rpm)} rpm`;

/** Only for a processor that mixes two kinds of core. */
export const coreKindsText = (kinds: Processor['coreKinds']): string | null =>
  kinds && kinds.performance > 0 && kinds.efficiency > 0 ? `${kinds.performance} performance and ${kinds.efficiency} efficiency` : null;

export const KIND_TEXT: Record<NonNullable<Graphics['kind']>, string> = {
  'built-in': 'Built into the processor',
  separate: 'Separate card',
  virtual: 'Virtual',
};

/** The lowest and highest reading there is, or null when there is none. */
export function range(history: readonly Snapshot[], read: Read): { lowest: number; highest: number } | null {
  const values = history.map(read).filter((v) => v !== null);
  return values.length ? { lowest: Math.min(...values), highest: Math.max(...values) } : null;
}

/** Finds the same card in every snapshot. Cards can come and go, and two can have the same name. */
export function cardReader(gpus: readonly Graphics[], index: number): (s: Snapshot) => Graphics | undefined {
  const model = gpus[index]?.model;
  const nth = gpus.slice(0, index).filter((g) => g.model === model).length;
  return (s) => s.gpus.filter((g) => g.model === model)[nth];
}

/** The busiest card stands for all of them, so the figure does not jump to an idle one. */
export function graphicsPercent(now: Snapshot | undefined): number | null {
  const known = (now?.gpus ?? []).map((g) => g.percent).filter((p) => p !== null);
  return known.length ? Math.max(...known) : null;
}

export function busiestThread(percents: readonly number[]): { thread: number; percent: number } | null {
  if (percents.length === 0) return null;
  const percent = Math.max(...percents);
  return { thread: percents.indexOf(percent) + 1, percent };
}

/** Readings come one by one, and some take a few seconds. Until then nothing is called missing. */
const SETTLED = 6;
export const settled = (history: readonly Snapshot[]): boolean => history.length >= SETTLED;

/** The newest known value of every figure, so that one missed reading does not count as missing. */
export function known<T extends object>(items: readonly T[]): T | undefined {
  const has = (value: unknown) => value !== null && !(Array.isArray(value) && value.length === 0);
  return items.reduce<T | undefined>(
    (all, item) => (all ? { ...all, ...Object.fromEntries(Object.entries(item).filter(([, v]) => has(v))) } : item),
    undefined,
  );
}

export type Fact = { label: string; value: string; range?: string };

export function rangeText(history: readonly Snapshot[], read: Read, show: (v: number) => string): string | undefined {
  const found = range(history, read);
  return found ? `Lowest ${show(found.lowest)}, highest ${show(found.highest)}` : undefined;
}

/** A figure that changes, or nothing when it was never reported. */
function live(history: readonly Snapshot[], label: string, read: Read, show: (v: number) => string): Fact[] {
  const last = history.at(-1);
  const now = last ? read(last) : null;
  const text = rangeText(history, read, show);
  return text ? [{ label, value: now === null ? 'Not reported just now' : show(now), range: text }] : [];
}

const fixed = <T,>(label: string, value: T | null, show: (v: T) => string): Fact[] => (value === null ? [] : [{ label, value: show(value) }]);

/** Every processor figure this computer reports, except the load, which has a chart. */
export function processorFacts(history: readonly Snapshot[]): Fact[] {
  const cpu = known(history.map((s) => s.cpu));
  if (!cpu) return [];
  const kinds = coreKindsText(cpu.coreKinds);
  return [
    ...fixed('Cores', cpu.cores, (n) => (kinds ? `${n}: ${kinds}` : `${n}`)),
    ...fixed('Threads', cpu.threads || null, String),
    ...fixed('Base speed', cpu.baseMhz, speed),
    ...live(history, 'Speed now', (s) => s.cpu.mhz, speed),
    ...fixed('Cache', cpu.cacheBytes, memorySize),
    ...live(history, 'Temperature', (s) => s.cpu.temperature, degrees),
  ];
}

/** The same for one graphics card. */
export function graphicsFacts(history: readonly Snapshot[], card: (s: Snapshot) => Graphics | undefined): Fact[] {
  const gpu = known(history.map(card).filter((g) => g !== undefined));
  if (!gpu) return [];
  return [
    ...fixed('Type', gpu.kind, (kind) => KIND_TEXT[kind]),
    ...fixed('Driver', gpu.driver, String),
    ...fixed('Own memory', gpu.memoryBytes, memorySize),
    ...live(history, 'Memory in use', (s) => card(s)?.memoryUsedBytes ?? null, memorySize),
    ...live(history, 'Temperature', (s) => card(s)?.temperature ?? null, degrees),
    ...live(history, 'Fan', (s) => card(s)?.fanRpm ?? null, turns),
  ];
}

const missing = (list: (string | false)[]) => {
  const names = list.filter((name) => name !== false);
  return names.length ? `This computer does not report ${join(names, 'or')}.` : null;
};

/** One short explanation of every processor figure that is not there. */
export function processorGaps(cpu: Processor, platform: Platform): string | null {
  const windowsHeat = platform === 'windows' && cpu.temperature === null;
  const gaps = missing([
    cpu.cores === null && 'the number of real cores',
    cpu.baseMhz === null && cpu.mhz !== null && 'the base speed',
    cpu.mhz === null && (cpu.baseMhz === null ? 'the speed' : 'the speed now'),
    cpu.cacheBytes === null && 'the cache',
    cpu.percent === null && 'the load',
    cpu.percent !== null && cpu.threadPercents.length === 0 && 'the load of each thread',
    cpu.temperature === null && !windowsHeat && 'the temperature',
  ]);
  // Windows can list the load of fewer threads than there are on a very large processor.
  const given = cpu.threadPercents.length;
  const part = given > 0 && given < cpu.threads ? `The load shown here covers only ${given} of the ${cpu.threads} threads.` : null;
  const heat = windowsHeat
    ? 'Windows gives the processor temperature only to programs that install a driver, and Deskmood does not install one.'
    : null;
  return [part, gaps, heat].filter(Boolean).join(' ') || null;
}

/** The same for one graphics card. Built-in graphics borrow memory and have no fan, so those are not gaps. */
export function graphicsGaps(gpu: Graphics): string | null {
  const borrows = gpu.kind === 'built-in' && gpu.memoryBytes === null;
  const gaps = missing([
    gpu.kind === null && 'the type of card',
    gpu.driver === null && 'the driver version',
    gpu.memoryBytes === null && !borrows && 'the memory of the card',
    gpu.memoryUsedBytes === null && 'the memory in use',
    gpu.percent === null && 'the load',
    gpu.temperature === null && 'the temperature',
    gpu.fanRpm === null && gpu.kind !== 'built-in' && gpu.kind !== 'virtual' && 'the fan speed',
  ]);
  return [borrows && 'It shares the memory of the computer.', gaps].filter(Boolean).join(' ') || null;
}
