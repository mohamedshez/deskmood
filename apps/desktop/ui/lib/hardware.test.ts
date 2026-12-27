import { expect, test } from 'vitest';
import type { Snapshot } from '@deskmood/core';
import { memorySize } from './format';
import {
  busiestThread,
  cardReader,
  coreKindsText,
  graphicsFacts,
  graphicsGaps,
  graphicsPercent,
  hardwareName,
  known,
  processorFacts,
  processorGaps,
  range,
  rangeText,
  speed,
} from './hardware';
import { exampleHardware, type Hardware, type Wave } from './preview-hardware';

const low: Wave = (_speed, from) => from;
const high: Wave = (_speed, _from, to) => to;
const reading = (kind: Hardware, wave = low, platform: 'windows' | 'macos' = 'windows') =>
  ({ at: 0, ...exampleHardware(kind, platform, wave) }) as Snapshot;
const value = (facts: { label: string; value: string }[], label: string) => facts.find((f) => f.label === label)?.value;

test('names lose their trademark signs and padding, and unknown names stay as they are', () => {
  expect(hardwareName('13th Gen Intel(R) Core(TM) i9-13900K', '')).toBe('13th Gen Intel Core i9-13900K');
  expect(hardwareName('AMD Radeon(TM) Graphics', '')).toBe('AMD Radeon Graphics');
  expect(hardwareName('AMD Ryzen 7 7800X3D 8-Core Processor           ', '')).toBe('AMD Ryzen 7 7800X3D 8-Core Processor');
  expect(hardwareName('Some Future Chip 9', '')).toBe('Some Future Chip 9');
  expect(hardwareName('  ', 'No name')).toBe('No name');
});

test('speeds and sizes read as people say them', () => {
  expect(speed(3400)).toBe('3.40 GHz');
  expect(speed(998)).toBe('1.00 GHz');
  expect(memorySize(12 * 1024 ** 3)).toBe('12 GB');
  expect(memorySize(17_095_983_104)).toBe('15.9 GB');
  expect(memorySize(33_792 * 1024)).toBe('33 MB');
  expect(memorySize(512 * 1024)).toBe('512 KB');
  expect(memorySize(0)).toBe('0 MB');
});

test('kinds of core are named only when there are two', () => {
  expect(coreKindsText({ performance: 8, efficiency: 4 })).toBe('8 performance and 4 efficiency');
  expect(coreKindsText({ performance: 8, efficiency: 0 })).toBeNull();
  expect(coreKindsText(null)).toBeNull();
});

test('lowest and highest skip the readings that are missing', () => {
  const history = [reading('intel', high), reading('virtual'), reading('intel', low)];
  expect(range(history, (s) => s.cpu.mhz)).toEqual({ lowest: 2100, highest: 5100 });
  expect(rangeText(history, (s) => s.cpu.mhz, speed)).toBe('Lowest 2.10 GHz, highest 5.10 GHz');
  expect(range(history, (s) => s.cpu.temperature)).toBeNull();
  expect(range([], (s) => s.cpu.mhz)).toBeNull();
});

test('one missed reading does not hide what is known, but the figure now stays honest', () => {
  const missed = reading('intel');
  const history = [reading('intel'), { ...missed, cpu: { ...missed.cpu, mhz: null, threadPercents: [] } }];
  expect(known(history.map((s) => s.cpu))).toMatchObject({ mhz: 2100, cores: 16 });
  expect(known(history.map((s) => s.cpu))?.threadPercents).toHaveLength(24);
  expect(processorFacts(history)).toContainEqual({
    label: 'Speed now',
    value: 'Not reported just now',
    range: 'Lowest 2.10 GHz, highest 2.10 GHz',
  });
});

test('a mixed Intel processor shows both kinds of core, and an AMD one does not', () => {
  const intel = processorFacts([reading('intel')]);
  expect(value(intel, 'Cores')).toBe('16: 8 performance and 8 efficiency');
  expect(value(intel, 'Threads')).toBe('24');
  expect(value(intel, 'Cache')).toBe('30 MB');
  expect(value(processorFacts([reading('amd')]), 'Cores')).toBe('8');
});

test('nothing that is missing is shown as a figure', () => {
  const history = [reading('virtual')];
  expect(processorFacts(history)).toEqual([{ label: 'Threads', value: '4' }]);
  expect(graphicsFacts(history, cardReader(history[0]!.gpus, 0))).toEqual([{ label: 'Type', value: 'Virtual' }]);
});

test('Windows says why there is no processor temperature, other systems only that there is none', () => {
  const { cpu } = reading('intel');
  expect(processorGaps(cpu, 'windows')).toBe(
    'Windows gives the processor temperature only to programs that install a driver, and Deskmood does not install one.',
  );
  expect(processorGaps(cpu, 'linux')).toBe('This computer does not report the temperature.');
  expect(processorGaps({ ...cpu, temperature: 50 }, 'windows')).toBeNull();
  expect(processorGaps(reading('virtual').cpu, 'linux')).toBe(
    'This computer does not report the number of real cores, the speed, the cache, the load or the temperature.',
  );
});

test('a load that covers only a part of the threads says so', () => {
  const { cpu } = reading('many');
  const half = { ...cpu, temperature: 50, threadPercents: cpu.threadPercents.slice(0, 64) };
  expect(processorGaps(half, 'windows')).toBe('The load shown here covers only 64 of the 128 threads.');
  expect(processorGaps({ ...cpu, temperature: 50 }, 'windows')).toBeNull();
});

test('built-in graphics are not said to miss a fan or memory of their own', () => {
  const [builtIn, separate] = reading('intel').gpus;
  expect(graphicsGaps(builtIn!)).toBe('It shares the memory of the computer. This computer does not report the temperature.');
  expect(graphicsGaps(separate!)).toBeNull();
  expect(graphicsGaps(reading('amd').gpus[0]!)).toBe('This computer does not report the fan speed.');
});

test('a card is followed by name when the order changes, also when two are the same', () => {
  const now = reading('intel');
  const [builtIn, separate] = now.gpus;
  const swapped = { ...now, gpus: [separate!, builtIn!] };
  expect(cardReader(now.gpus, 1)(swapped)).toBe(separate);
  const twin = { ...separate!, percent: 99 };
  expect(cardReader([separate!, twin], 1)({ ...now, gpus: [separate!, twin] })).toBe(twin);
  expect(cardReader(now.gpus, 1)({ ...now, gpus: [builtIn!] })).toBeUndefined();
});

test('the busiest card and the busiest thread stand for the rest', () => {
  expect(graphicsPercent(reading('intel', high))).toBe(64);
  expect(graphicsPercent(reading('virtual'))).toBeNull();
  expect(graphicsPercent(undefined)).toBeNull();
  expect(busiestThread([3, 80, 12])).toEqual({ thread: 2, percent: 80 });
  expect(busiestThread([])).toBeNull();
});
