import type { Graphics, Platform, Processor, Snapshot } from '@deskmood/core';

/** Example computers for the preview and the tests. Never part of the built app. */

const MIB = 1024 ** 2;
const GIB = 1024 ** 3;

export const HARDWARE = ['intel', 'amd', 'virtual', 'many'] as const;
export type Hardware = (typeof HARDWARE)[number];

/** Moves slowly between two figures. */
export type Wave = (speed: number, low: number, high: number) => number;

const threads = (count: number, wave: Wave) =>
  Array.from({ length: count }, (_, i) => wave(3 + (i % 7), (i * 13) % 9, 12 + ((i * 37) % 80)));

const average = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

const card = (model: string, rest: Partial<Graphics> = {}): Graphics => ({
  model,
  vendor: null,
  kind: null,
  driver: null,
  memoryBytes: null,
  memoryUsedBytes: null,
  percent: null,
  temperature: null,
  fanRpm: null,
  ...rest,
});

function processor(kind: Hardware, wave: Wave): Processor {
  switch (kind) {
    case 'intel': {
      const threadPercents = threads(24, wave);
      return {
        model: '13th Gen Intel(R) Core(TM) i7-13700K',
        vendor: 'Intel',
        cores: 16,
        threads: 24,
        coreKinds: { performance: 8, efficiency: 8 },
        baseMhz: 3400,
        mhz: wave(6, 2100, 5100),
        cacheBytes: 30 * MIB,
        percent: average(threadPercents),
        threadPercents,
        temperature: wave(30, 44, 71),
      };
    }
    case 'amd': {
      const threadPercents = threads(16, wave);
      return {
        model: 'AMD Ryzen 7 7800X3D 8-Core Processor           ',
        vendor: 'AMD',
        cores: 8,
        threads: 16,
        coreKinds: null,
        baseMhz: 4200,
        mhz: wave(6, 3600, 4900),
        cacheBytes: 96 * MIB,
        percent: average(threadPercents),
        threadPercents,
        temperature: wave(30, 48, 78),
      };
    }
    case 'many': {
      const threadPercents = threads(128, wave);
      return {
        model: 'AMD EPYC 7763 64-Core Processor',
        vendor: 'AMD',
        cores: 64,
        threads: 128,
        coreKinds: null,
        baseMhz: 2450,
        mhz: wave(6, 2400, 3400),
        cacheBytes: 256 * MIB,
        percent: average(threadPercents),
        threadPercents,
        temperature: null,
      };
    }
    case 'virtual':
      return {
        model: 'Virtual processor',
        vendor: null,
        cores: null,
        threads: 4,
        coreKinds: null,
        baseMhz: null,
        mhz: null,
        cacheBytes: null,
        percent: null,
        threadPercents: [],
        temperature: null,
      };
  }
}

function cards(kind: Hardware, wave: Wave): Graphics[] {
  switch (kind) {
    case 'intel':
      return [
        card('Intel(R) UHD Graphics 770', {
          vendor: 'Intel',
          kind: 'built-in',
          driver: '31.0.101.5186',
          memoryUsedBytes: wave(20, 0.2, 0.7) * GIB,
          percent: wave(8, 0, 14),
        }),
        card('NVIDIA GeForce RTX 4070', {
          vendor: 'NVIDIA',
          kind: 'separate',
          driver: '32.0.15.6094',
          memoryBytes: 12 * GIB,
          memoryUsedBytes: wave(25, 1.4, 5.2) * GIB,
          percent: wave(11, 2, 64),
          temperature: wave(35, 41, 66),
          fanRpm: wave(35, 0, 1650),
        }),
      ];
    case 'amd':
      return [
        card('AMD Radeon RX 7900 XTX', {
          vendor: 'AMD',
          kind: 'separate',
          driver: '32.0.12033.1030',
          memoryBytes: 24 * GIB,
          memoryUsedBytes: wave(25, 1.1, 9.8) * GIB,
          percent: wave(11, 3, 81),
          temperature: wave(35, 43, 72),
        }),
      ];
    case 'many':
      return [card('Microsoft Basic Display Adapter', { driver: '10.0.26100.1' })];
    case 'virtual':
      return [card('Microsoft Hyper-V Video', { kind: 'virtual' })];
  }
}

/** As on a real computer, Windows does not give the temperature of the processor. */
export function exampleHardware(kind: Hardware, platform: Platform, wave: Wave): Pick<Snapshot, 'cpu' | 'gpus'> {
  const cpu = processor(kind, wave);
  return { cpu: platform === 'windows' ? { ...cpu, temperature: null } : cpu, gpus: cards(kind, wave) };
}
