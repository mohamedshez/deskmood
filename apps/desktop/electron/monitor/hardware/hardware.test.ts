import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Graphics, Processor } from '@deskmood/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Snapshots } from '../snapshots';
import { WindowsHardware } from './index';
import { otherGraphics, otherProcessor, processorHeat, type CpuFacts, type GpuFacts } from './other';
import { hardwareInWords } from './summary';
import type { Hardware } from './types';
import { readerEnvironment, WindowsReader, type Running } from './windows-reader';
import { WINDOWS_SCRIPT } from './windows-script';

const FACTS = '{"kind":"facts","direct":true,"processors":[{"name":"Intel(R) N100","cores":4,"threads":4}]}\n';
const LIVE = '{"kind":"live","mhz":800,"performance":200,"cards":[]}\n';

/** Stands in for PowerShell. */
class FakePowerShell implements Running {
  say: (piece: string) => void = () => {};
  end: (reason: string, missing: boolean) => void = () => {};
  killed = false;
  constructor(readonly plain: boolean) {}
  onText(listener: (piece: string) => void): void {
    this.say = listener;
  }
  onEnd(listener: (reason: string, missing: boolean) => void): void {
    this.end = listener;
  }
  kill(): void {
    this.killed = true;
  }
}

function setUp() {
  const started: FakePowerShell[] = [];
  const reader = new WindowsReader((plain) => {
    const child = new FakePowerShell(plain);
    started.push(child);
    return child;
  });
  const last = () => started.at(-1) as FakePowerShell;
  return { reader, started, last };
}

describe('the Windows reader', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs one program while it is wanted and stops it after', () => {
    const { reader, started, last } = setUp();
    reader.start();
    reader.start();
    expect(started).toHaveLength(1);
    last().say(FACTS + LIVE);
    expect(reader.live?.mhz).toBe(800);
    reader.stop();
    expect(last().killed).toBe(true);
    expect(reader.live).toBeNull();
    expect(reader.facts).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores an old program after a new start', () => {
    const { reader, started } = setUp();
    reader.start();
    reader.stop();
    reader.start();
    started[0]?.say(FACTS + LIVE);
    started[0]?.end('late', false);
    expect(reader.facts).toBeNull();
    expect(started).toHaveLength(2);
    reader.stop();
  });

  it('tries three times, the last time without the compiled part, and then gives up', () => {
    const { reader, started, last } = setUp();
    reader.start();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      last().end('It broke.', false);
      vi.advanceTimersByTime(60_000);
    }
    expect(started.map((child) => child.plain)).toEqual([false, false, true]);
    expect(reader).toMatchObject({ gaveUp: true, lastProblem: 'It broke.' });
    reader.stop();
    reader.start();
    expect(started).toHaveLength(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives up at once when there is no PowerShell', () => {
    const { reader, started, last } = setUp();
    reader.start();
    last().end('not found', true);
    vi.advanceTimersByTime(60_000);
    expect(started).toHaveLength(1);
    expect(reader.gaveUp).toBe(true);
  });

  it('does not start again after a failure when nobody looks', () => {
    const { reader, started, last } = setUp();
    reader.start();
    last().end('It broke.', false);
    reader.stop();
    vi.advanceTimersByTime(60_000);
    expect(started).toHaveLength(1);
  });

  it('replaces a program that says nothing useful for a long time', () => {
    const { reader, started } = setUp();
    reader.start();
    for (let second = 0; second < 41; second += 1) {
      started[0]?.say('garbage\n');
      vi.advanceTimersByTime(1000);
    }
    expect(started[0]?.killed).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(started).toHaveLength(2);
    reader.stop();
  });

  it('forgets earlier failures after a long time without one', () => {
    const { reader, started, last } = setUp();
    reader.start();
    for (let failure = 0; failure < 4; failure += 1) {
      last().end('It broke.', false);
      vi.advanceTimersByTime(10_000);
      for (let time = 0; time < 11; time += 1) {
        vi.advanceTimersByTime(30_000);
        last().say(LIVE);
      }
    }
    expect(reader.gaveUp).toBe(false);
    expect(started).toHaveLength(5);
    reader.stop();
  });

  it('does not show old live figures', () => {
    const { reader, last } = setUp();
    reader.start();
    last().say(FACTS + LIVE);
    vi.advanceTimersByTime(16_000);
    expect(reader.live).toBeNull();
    expect(reader.facts).not.toBeNull();
    reader.stop();
  });

  it('feeds the hardware, and the self-test can tell that it works', async () => {
    const { reader, last } = setUp();
    const hardware = new WindowsHardware(reader);
    hardware.start();
    const problem = hardware.problem(1000);
    last().say(FACTS.slice(0, 40));
    last().say(FACTS.slice(40) + LIVE);
    expect(await problem).toBeNull();
    expect((await hardware.read()).cpu).toMatchObject({ model: 'Intel N100', cores: 4, mhz: 1600 });
    hardware.stop();
  });

  it('uses the other way when the reader gave up, and the self-test says so', async () => {
    const { reader, last } = setUp();
    const other = { cpu: { model: 'Other' }, gpus: [] } as never;
    const hardware = new WindowsHardware(reader, { read: () => Promise.resolve(other) });
    hardware.start();
    const reading = hardware.read();
    last().end('PowerShell is blocked.', true);
    expect(await reading).toBe(other);
    expect(await hardware.problem(1000)).toBe('The Windows reader gave nothing. PowerShell is blocked.');
  });

  it('does not hand on the module folders of a newer PowerShell, however the name is written', () => {
    const env = readerEnvironment({ Path: 'C:\\Windows', PSModulePath: 'a', PSMODULEPATH: 'b' }, true);
    expect(env).toEqual({ Path: 'C:\\Windows', DESKMOOD_PARENT: String(process.pid), DESKMOOD_PLAIN: '1' });
  });

  it('does not keep the first reading waiting for ever', async () => {
    const { reader } = setUp();
    const hardware = new WindowsHardware(reader);
    hardware.start();
    const reading = hardware.read();
    await vi.advanceTimersByTimeAsync(5000);
    expect((await reading).gpus).toEqual([]);
    hardware.stop();
  });
});

describe('the script for Windows', () => {
  it('fits on a command line, where every quote takes two places', () => {
    expect(WINDOWS_SCRIPT.length + WINDOWS_SCRIPT.split('"').length).toBeLessThan(30_000);
  });

  it('closes the C# part at the start of a line, as PowerShell asks', () => {
    expect(WINDOWS_SCRIPT).toMatch(/\n {2}\$code = @'\n[^]*\n'@\n/);
    expect(WINDOWS_SCRIPT.split("\n'@")).toHaveLength(2);
  });

  it('asks for nothing that identifies the computer', () => {
    expect(WINDOWS_SCRIPT).not.toMatch(/serial|uuid|PNPDeviceID|ProcessorId|DeviceID|MACAddress|EncodedCommand|Invoke-|Set-/i);
  });
});

describe('macOS and Linux', () => {
  const cpu = (more: Partial<CpuFacts> = {}): CpuFacts => ({
    manufacturer: 'AMD', vendor: 'AuthenticAMD', physicalCores: 8, performanceCores: 8, efficiencyCores: 0, cache: { l3: 33554432 }, ...more,
  });
  const card = (more: Partial<GpuFacts>): GpuFacts => ({ vendor: '', model: '', bus: '', vram: null, vramDynamic: false, ...more });

  it('reads an AMD processor on Linux', () => {
    const node = { model: 'AMD Ryzen 7 5800H with Radeon Graphics', threads: 16, mhz: 1850 };
    expect(otherProcessor('linux', node, { facts: cpu(), baseMhz: 3200, temperature: 47 })).toEqual({
      model: 'AMD Ryzen 7 5800H', vendor: 'AMD', cores: 8, threads: 16, coreKinds: null, baseMhz: 3200, mhz: 1850, cacheBytes: 33554432, temperature: 47,
    });
  });

  it('reads the two kinds of cores of a Mac and no made-up speed', () => {
    const facts = cpu({ manufacturer: 'Apple', vendor: '', physicalCores: 10, performanceCores: 8, efficiencyCores: 2, cache: { l3: 0 } });
    expect(otherProcessor('macos', { model: 'Apple M1 Pro', threads: 10, mhz: 2400 }, { facts, baseMhz: null, temperature: null })).toMatchObject({
      vendor: 'Apple', cores: 10, coreKinds: { performance: 8, efficiency: 2 }, baseMhz: null, mhz: null, cacheBytes: null,
    });
  });

  it('does not take threads for cores when the system did not answer', () => {
    const facts = cpu({ manufacturer: '', vendor: '', physicalCores: 16 });
    const node = { model: 'Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz', threads: 12, mhz: null };
    expect(otherProcessor('linux', node, { facts, baseMhz: null, temperature: null })).toMatchObject({ cores: null, baseMhz: 3700 });
    expect(otherProcessor('linux', node, { facts: null, baseMhz: null, temperature: null }).cores).toBeNull();
  });

  it('tells built-in from separate only when the system does', () => {
    const gpus = otherGraphics('linux', [
      card({ vendor: 'Intel Corporation', model: 'UHD Graphics 630', bus: 'Onboard', vramDynamic: true, vram: 256, busAddress: '00:02.0' }),
      card({ vendor: 'NVIDIA Corporation', model: 'GeForce GTX 1060', bus: 'Onboard', memoryTotal: 6144, memoryUsed: 512, utilizationGpu: 3, temperatureGpu: 41, busAddress: '01:00.0' }),
      card({ vendor: 'NVIDIA Corporation', model: 'GeForce GTX 1060', bus: 'Onboard', busAddress: '01:00.0' }),
      card({ vendor: 'AMD', model: 'Navi 48', bus: 'PCIe', vram: 256, busAddress: '02:00.0' }),
    ]);
    expect(gpus).toMatchObject([
      { kind: 'built-in', memoryBytes: null },
      { kind: null, vendor: 'NVIDIA', memoryBytes: 6144 * 1024 ** 2, percent: 3, temperature: 41, fanRpm: null },
      { kind: 'separate', memoryBytes: null },
    ]);
    expect(otherGraphics('macos', [card({ vendor: 'Apple', model: 'Apple M1 Pro', bus: 'Built-In' })])).toMatchObject([{ kind: 'built-in', vendor: 'Apple' }]);
  });

  it('reads the sensor inside the processor and no other', async () => {
    const folder = await mkdtemp(path.join(os.tmpdir(), 'deskmood-sensors-'));
    const sensor = async (entry: string, files: Record<string, string>) => {
      await mkdir(path.join(folder, entry));
      for (const [name, text] of Object.entries(files)) await writeFile(path.join(folder, entry, name), `${text}\n`);
    };
    try {
      await sensor('hwmon0', { name: 'acpitz', temp1_input: '27800' });
      expect(await processorHeat(folder)).toBeNull();
      await sensor('hwmon1', { name: 'k10temp', temp1_input: '68000', temp2_input: '48000', temp2_label: 'Tdie' });
      expect(await processorHeat(folder)).toBe(48);
      expect(await processorHeat(path.join(folder, 'missing'))).toBeNull();
    } finally {
      await rm(folder, { recursive: true });
    }
  });
});

describe('the self-test sentence', () => {
  const cpu: Processor = {
    model: 'Intel Core i9-13900K', vendor: 'Intel', cores: 24, threads: 32, coreKinds: { performance: 8, efficiency: 16 }, baseMhz: 3000, mhz: null,
    cacheBytes: 36 * 1024 ** 2, percent: 1, threadPercents: [], temperature: null,
  };
  const gpu: Graphics = {
    model: 'Card', vendor: null, kind: 'separate', driver: null, memoryBytes: 8 * 1024 ** 3, memoryUsedBytes: null, percent: 0, temperature: null, fanRpm: 0,
  };

  it('names only what could be read', () => {
    expect(hardwareInWords(cpu, [gpu])).toBe(
      'Intel Core i9-13900K, 24 real cores, 32 threads, 8 performance and 16 efficiency, base 3000 MHz, 36 MB cache. Card, separate card, 8 GB memory, 0% busy, fan 0 rpm.',
    );
    expect(hardwareInWords({ ...cpu, cores: null, coreKinds: null, baseMhz: null, cacheBytes: null }, [])).toBe(
      'Intel Core i9-13900K, an unknown number of real cores, 32 threads. No graphics card reported.',
    );
  });
});

it('reads the hardware only while someone looks, or for one reading', async () => {
  const calls: string[] = [];
  const hardware: Hardware = {
    start: () => void calls.push('start'),
    stop: () => void calls.push('stop'),
    read: () => Promise.resolve({ cpu: { model: 'Test' }, gpus: [] } as never),
    problem: () => Promise.resolve(null),
    note: () => null,
  };
  const snapshots = new Snapshots('macos', () => false, () => {}, hardware);
  const snapshot = await snapshots.read();
  expect(calls).toEqual(['start', 'stop']);
  expect(snapshot.cpu.model).toBe('Test');
  calls.length = 0;
  snapshots.setWanted(true);
  await snapshots.read();
  expect(calls).toEqual(['start']);
  snapshots.setWanted(false);
  expect(calls).toEqual(['start', 'stop']);
});
