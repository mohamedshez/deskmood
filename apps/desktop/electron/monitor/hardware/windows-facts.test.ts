import { describe, expect, it } from 'vitest';
import type { OsProcessor } from './types';
import { Lines, parseLine, windowsGraphics, windowsProcessor, type Facts, type Live } from './windows-facts';

const GB = 1024 ** 3;

/** Goes through the real parser, so the tests use what a line from the script becomes. */
const facts = (given: object): Facts => parseLine(JSON.stringify({ kind: 'facts', direct: true, note: null, ...given })) as Facts;
const live = (given: object): Live => parseLine(JSON.stringify({ kind: 'live', ...given })) as Live;
const node = (threads: number, mhz: number | null = null): OsProcessor => ({ model: 'From Node', threads, mhz });
const socket = (name: string, cores: number, threads: number, mhz: number, cacheKb: number, maker = 'GenuineIntel') => ({ name, maker, cores, threads, mhz, cacheKb });
const adapter = (id: number, name: string, more: object = {}) => ({ id, name, flags: 0x3, integrated: false, memory: 8 * GB, ...more });
const controller = (name: string, more: object = {}) => ({ name, maker: null, driver: '1.2.3', memory: 0, error: 0, ...more });

describe('lines', () => {
  it('joins pieces and cuts them at the line ends', () => {
    const lines = new Lines();
    expect(lines.push('{"a":')).toEqual([]);
    expect(lines.push('1}\r\n{"b":2}\n{"c"')).toEqual(['{"a":1}', '{"b":2}']);
    expect(lines.push(':3}\n')).toEqual(['{"c":3}']);
  });

  it('drops a line that is too long and goes on with the next', () => {
    const lines = new Lines(10);
    expect(lines.push('x'.repeat(11))).toEqual([]);
    expect(lines.push('x'.repeat(50))).toEqual([]);
    expect(lines.push('end\nnext\n')).toEqual(['next']);
    expect(lines.push(`${'y'.repeat(20)}\nok\n`)).toEqual(['ok']);
  });

  it.each(['', 'WARNING: something', '{"kind":"facts"', '[]', 'null', '{"kind":"other"}'])('ignores %j', (line) => {
    expect(parseLine(line)).toBeNull();
  });

  it('accepts a byte order mark', () => {
    expect(parseLine('\uFEFF{"kind":"live"}')).toEqual({ kind: 'live', mhz: null, performance: null, cards: [] });
  });

  it('keeps the good parts of a line with bad ones', () => {
    const read = facts({ direct: 'yes', processors: [{ name: 5, cores: -1, threads: '8', mhz: 3000 }, 'no'], adapters: [{ name: 'without a number' }], coreClasses: ['x', 4] });
    expect(read.direct).toBe(false);
    expect(read.processors).toEqual([{ name: null, maker: null, cores: null, threads: null, mhz: 3000, cacheKb: null }]);
    expect(read.adapters).toEqual([]);
    expect(read.coreClasses).toEqual([4]);
  });

  it('understands how old PowerShell writes lists', () => {
    const one = socket('Intel(R) N100', 4, 4, 806, 6144);
    expect(facts({ processors: one }).processors).toHaveLength(1);
    expect(facts({ processors: { value: [one, one], Count: 2 } }).processors).toHaveLength(2);
    expect(facts({ processors: Array.from({ length: 500 }, () => one) }).processors).toHaveLength(128);
  });
});

describe('the processor on Windows', () => {
  // Names, counts and speeds from public reports. The cache of the ones marked "derived" comes from the maker's figures.
  it.each([
    ['Intel(R) Core(TM) i7-7700K CPU @ 4.20GHz', 4, 8, 4200, 8192, [4]],
    ['Intel(R) Core(TM) i5-7200U CPU @ 2.50GHz', 2, 4, 2701, 3072, [2]],
    ['12th Gen Intel(R) Core(TM) i5-12490F', 6, 12, 3000, 20480, [6]],
    ['13th Gen Intel(R) Core(TM) i9-13900K', 24, 32, 3000, 36864, [16, 8]], // derived
    ['Intel(R) Core(TM) i7-14700K', 20, 28, 3400, 33792, [12, 8]], // derived
    ['Intel(R) Core(TM) Ultra 7 155H', 16, 22, 1400, 24576, [2, 8, 6]], // derived
    ['Intel(R) Core(TM) Ultra 9 288V', 8, 8, 3300, 12288, [4, 4]], // derived
    ['Intel(R) N100', 4, 4, 806, 6144, [4]], // derived
    ['AMD FX(tm)-8320 Eight-Core Processor', 4, 8, 3500, 8192, [4]],
    ['AMD Ryzen 5 3500U with Radeon Vega Mobile Gfx', 4, 8, 2100, 4096, [4]],
    ['AMD Ryzen 9 3900X 12-Core Processor', 12, 24, 3801, 65536, [12]],
    ['AMD Ryzen 5 7600X 6-Core Processor             ', 6, 12, 4701, 32768, [6]],
    ['AMD Ryzen 9 7950X 16-Core Processor', 16, 32, 4501, 65536, [16]],
    ['AMD Ryzen AI 7 350 w/ Radeon 860M', 8, 16, 2000, 16384, [4, 4]], // derived
    ['AMD Ryzen Threadripper 3970X 32-Core Processor', 32, 64, 3701, 131072, [32]], // derived
  ])('%s', (name, cores, threads, mhz, cacheKb, coreClasses) => {
    const cpu = windowsProcessor(facts({ processors: [socket(name, cores, threads, mhz, cacheKb)], coreClasses }), null, node(threads, mhz));
    const kinds = { performance: coreClasses.at(-1), efficiency: cores - (coreClasses.at(-1) ?? 0) };
    expect(cpu).toMatchObject({ cores, threads, baseMhz: mhz, mhz: null, cacheBytes: cacheKb * 1024, temperature: null });
    expect(cpu.coreKinds).toEqual(coreClasses.length > 1 ? kinds : null);
  });

  it('adds up several sockets and takes the largest cache', () => {
    const one = socket('Intel(R) Xeon(R) Gold 6148 CPU @ 2.40GHz', 20, 40, 2400, 28160);
    const cpu = windowsProcessor(facts({ processors: [one, one] }), null, node(80));
    expect(cpu).toMatchObject({ model: 'Intel Xeon Gold 6148', cores: 40, threads: 80, cacheBytes: 28160 * 1024 });
  });

  it('counts every thread when Node sees only one group of 64', () => {
    const cpu = windowsProcessor(facts({ processors: [socket('AMD EPYC 7763 64-Core Processor', 64, 128, 2450, 262144)] }), null, node(64));
    expect(cpu).toMatchObject({ cores: 64, threads: 128 });
  });

  it('believes the counts of a virtual machine and not the name', () => {
    const cpu = windowsProcessor(facts({ processors: [socket('AMD EPYC 7H12 64-Core Processor', 58, 58, 2600, 0)] }), null, node(58));
    expect(cpu).toMatchObject({ cores: 58, threads: 58, cacheBytes: null });
  });

  it('uses the kernel for the cores when the class has none, and says null when neither knows', () => {
    const without = socket('Intel(R) N100', 0, 4, 0, 0);
    expect(windowsProcessor(facts({ processors: [without], coreClasses: [4] }), null, node(4)).cores).toBe(4);
    expect(windowsProcessor(facts({ processors: [without] }), null, node(4))).toMatchObject({ cores: null, baseMhz: null });
    expect(windowsProcessor(facts({ processors: [socket('X', 8, 4, 0, 0)] }), null, node(4)).cores).toBeNull();
  });

  it('works without any class', () => {
    expect(windowsProcessor(facts({}), null, node(12, 2592))).toEqual({
      model: 'From Node',
      vendor: null,
      cores: null,
      threads: 12,
      coreKinds: null,
      baseMhz: 2592,
      mhz: null,
      cacheBytes: null,
      temperature: null,
    });
  });

  it('works out the speed now, and leaves out a counter that gives nothing', () => {
    const at = (mhz: number | null, performance: number | null) => windowsProcessor(facts({}), live({ mhz, performance }), node(8)).mhz;
    expect(at(3600, 125)).toBe(4500);
    expect(at(3600, 0)).toBeNull();
    expect(at(0, 100)).toBeNull();
    expect(at(null, 100)).toBeNull();
    expect(at(3600, 90_000)).toBeNull();
  });
});

describe('the graphics on Windows', () => {
  it('shows a separate card first, with its own memory and live figures', () => {
    const gpus = windowsGraphics(
      facts({
        adapters: [
          adapter(0, 'Intel(R) UHD Graphics 770', { integrated: true, memory: 128 * 1024 ** 2 }),
          adapter(1, 'AMD Radeon RX 9070', { memory: 17095983104 }),
          adapter(2, 'Microsoft Basic Render Driver', { flags: 0x5, memory: 0 }),
        ],
        controllers: [
          controller('AMD Radeon RX 9070', { maker: 'Advanced Micro Devices, Inc.', driver: '32.0.1', memory: 4293918720 }),
          controller('Intel(R) UHD Graphics 770', { maker: 'Intel Corporation', memory: 1073741824 }),
        ],
      }),
      live({
        cards: [
          { id: 1, percent: 140, memoryUsed: 2 * GB, temperature: 615, fan: 1200, maxFan: 3000 },
          { id: 0, percent: 7, memoryUsed: 5, temperature: 0, fan: 0, maxFan: 0 },
        ],
      }),
    );
    expect(gpus).toEqual([
      { model: 'AMD Radeon RX 9070', vendor: 'AMD', kind: 'separate', driver: '32.0.1', memoryBytes: 17095983104, memoryUsedBytes: 2 * GB, percent: 100, temperature: 61.5, fanRpm: 1200 },
      { model: 'Intel UHD Graphics 770', vendor: 'Intel', kind: 'built-in', driver: '1.2.3', memoryBytes: null, memoryUsedBytes: null, percent: 7, temperature: null, fanRpm: null },
    ]);
  });

  it('says a fan stands still only when there is a fan', () => {
    const fan = (now: number, maxFan: number | null) =>
      windowsGraphics(facts({ adapters: [adapter(0, 'A')] }), live({ cards: [{ id: 0, fan: now, maxFan }] }))[0]?.fanRpm;
    expect([fan(0, 3000), fan(0, 0), fan(0, null), fan(4294967295, 3000)]).toEqual([0, null, null, null]);
  });

  it('keeps two identical cards as two, each with its own figures', () => {
    const name = 'NVIDIA GeForce RTX 3070 Ti';
    const gpus = windowsGraphics(
      facts({ adapters: [adapter(0, name), adapter(1, name)], controllers: [controller(name), controller(name)] }),
      live({ cards: [{ id: 0, percent: 10 }, { id: 1, percent: 90 }] }),
    );
    expect(gpus.map((gpu) => gpu.percent)).toEqual([10, 90]);
  });

  it('shows a card once when Windows lists it twice', () => {
    const name = 'NVIDIA GeForce RTX 4070 Laptop GPU';
    expect(windowsGraphics(facts({ adapters: [adapter(0, name), adapter(1, name)], controllers: [controller(name)] }), null)).toHaveLength(1);
    expect(windowsGraphics(facts({ adapters: [adapter(0, name), adapter(0, name)] }), null)).toHaveLength(1);
  });

  it('pairs the one card that has two names', () => {
    const gpus = windowsGraphics(
      facts({
        adapters: [adapter(0, 'Radeon RX 570 Series'), adapter(1, 'Microsoft Basic Render Driver', { flags: 0x4 })],
        controllers: [controller('AMD Radeon RX 570')],
      }),
      null,
    );
    expect(gpus).toMatchObject([{ model: 'AMD Radeon RX 570', kind: 'separate', memoryBytes: 8 * GB }]);
  });

  it.each([
    ['both kinds in one laptop', { flags: 0x13, integrated: null }, 'separate'],
    ['the built-in one of a laptop', { flags: 0x23, integrated: null }, 'built-in'],
    ['an answer from the newer system part', { flags: 0x3, integrated: true }, 'built-in'],
    ['no answer at all', { flags: null, integrated: null }, null],
    ['a screen that is not real', { flags: 0x43, integrated: false }, 'virtual'],
    ['a card shared with a virtual machine', { flags: 0x83, integrated: false }, 'virtual'],
  ])('tells the kind: %s', (_, more, kind) => {
    expect(windowsGraphics(facts({ adapters: [adapter(0, 'Some Card', more)] }), null)[0]?.kind).toBe(kind);
  });

  it('shows no memory when it cannot tell whose memory it is', () => {
    const [gpu] = windowsGraphics(facts({ direct: false, controllers: [controller('Intel(R) UHD Graphics 770', { memory: 1073741824 })] }), null);
    expect(gpu).toMatchObject({ model: 'Intel UHD Graphics 770', kind: null, memoryBytes: null, percent: null, temperature: null });
  });

  it('does not show the highest value of the old memory figure', () => {
    const memory = (old: number, registry: object[] = []) =>
      windowsGraphics(facts({ adapters: [adapter(0, 'Card', { memory: -1 })], controllers: [controller('Card', { memory: old })], registry }), null)[0]?.memoryBytes;
    expect(memory(2147483648)).toBe(2147483648);
    expect(memory(4293918720)).toBeNull();
    expect(memory(2147479552)).toBeNull();
    expect(memory(4293918720, [{ name: 'Card', driver: '1.2.3', memory: 17095983104 }])).toBe(17095983104);
    // Left behind by a driver that is no longer used.
    expect(memory(4293918720, [{ name: 'Card', driver: '0.9', memory: 5 * GB }])).toBeNull();
  });

  it('shows what a virtual machine has, and nothing when there is nothing', () => {
    const software = adapter(0, 'Microsoft Basic Render Driver', { flags: 0x5 });
    expect(windowsGraphics(facts({ adapters: [software] }), null)).toMatchObject([{ model: 'Microsoft Basic Render Driver', kind: 'virtual', memoryBytes: null }]);
    expect(windowsGraphics(facts({ adapters: [software], controllers: [controller('Microsoft Hyper-V Video')] }), null)).toMatchObject([
      { model: 'Microsoft Hyper-V Video', kind: 'virtual' },
    ]);
    expect(windowsGraphics(facts({}), null)).toEqual([]);
  });

  it('leaves out a card that is turned off and a processor for AI', () => {
    const given = facts({
      adapters: [adapter(0, 'AI Boost', { flags: 0x801 }), adapter(1, 'Real')],
      controllers: [controller('Off', { error: 22 }), controller('Real')],
    });
    expect(windowsGraphics(given, null).map((gpu) => gpu.model)).toEqual(['Real']);
  });
});
