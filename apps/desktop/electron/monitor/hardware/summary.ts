import type { Graphics, Processor } from '@deskmood/core';

const KIND = { 'built-in': 'built-in', separate: 'separate card', virtual: 'virtual' } as const;

const size = (bytes: number): string => (bytes >= 1024 ** 3 ? `${+(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.round(bytes / 1024 ** 2)} MB`);
/** A figure in words, or null when the computer does not report it. */
const say = <T>(value: T | null, words: (value: T) => string): string | null => (value === null ? null : words(value));
const join = (name: string, parts: (string | null)[]): string => [name, ...parts.filter((part) => part !== null)].join(', ');

export const coresInWords = ({ cores, threads }: Processor): string => `${cores ?? 'an unknown number of'} real cores, ${threads} threads`;

/** One sentence for the processor and one for each graphics card, with only what could be read. */
export function hardwareInWords(cpu: Processor, gpus: readonly Graphics[]): string {
  const processor = join(cpu.model, [
    coresInWords(cpu),
    say(cpu.coreKinds, (kinds) => `${kinds.performance} performance and ${kinds.efficiency} efficiency`),
    say(cpu.baseMhz, (mhz) => `base ${mhz} MHz`),
    say(cpu.mhz, (mhz) => `now ${mhz} MHz`),
    say(cpu.cacheBytes, (bytes) => `${size(bytes)} cache`),
    say(cpu.temperature, (degrees) => `${Math.round(degrees)} °C`),
  ]);
  const cards = gpus.map((gpu) =>
    join(gpu.model, [
      gpu.kind && KIND[gpu.kind],
      say(gpu.driver, (driver) => `driver ${driver}`),
      say(gpu.memoryBytes, (bytes) => `${size(bytes)} memory`),
      say(gpu.memoryUsedBytes, (bytes) => `${size(bytes)} used`),
      say(gpu.percent, (percent) => `${Math.round(percent)}% busy`),
      say(gpu.temperature, (degrees) => `${Math.round(degrees)} °C`),
      say(gpu.fanRpm, (rpm) => `fan ${rpm} rpm`),
    ]),
  );
  return [processor, ...(cards.length > 0 ? cards : ['No graphics card reported'])].join('. ') + '.';
}
