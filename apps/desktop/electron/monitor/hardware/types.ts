import type { Graphics, Processor } from '@deskmood/core';

/** The parts of the computer. The use of the processor comes from elsewhere, because every system reports it the same way. */
export type HardwareReading = { cpu: Omit<Processor, 'percent' | 'threadPercents'>; gpus: Graphics[] };

/** What Node knows about the processor on every system. */
export type OsProcessor = { model: string; threads: number; mhz: number | null };

export type Hardware = {
  /** Call when someone starts looking at the figures. */
  start(): void;
  /** Call when nobody looks any more, and before the app quits. */
  stop(): void;
  read(): Promise<HardwareReading>;
  /** For the self-test: waits for the reader, and says what is wrong or null. */
  problem(ms: number): Promise<string | null>;
  /** For the self-test: what could not be read, in words, or null. */
  note(): string | null;
};
