import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Graphics, Platform } from '@deskmood/core';
import { cpu, gpu } from 'systeminformation';
import { isVirtualName, makerOf, statedMhz, tidyGraphics, tidyProcessor } from './names';
import type { Hardware, HardwareReading, OsProcessor } from './types';

const MB = 1024 ** 2;
/** Reading the graphics starts another program, and is the slowest reading there is. */
const GRAPHICS_EVERY_MS = 15_000;
const SENSORS = '/sys/class/hwmon';
const BASE_SPEED = '/sys/devices/system/cpu/cpu0/cpufreq/base_frequency';

type Cpu = Awaited<ReturnType<typeof cpu>>;
type Gpu = Awaited<ReturnType<typeof gpu>>[number];
export type CpuFacts = Pick<Cpu, 'manufacturer' | 'vendor' | 'physicalCores' | 'performanceCores' | 'efficiencyCores'> & { cache: { l3: number | null } | null };
export type GpuFacts = Pick<
  Gpu,
  'vendor' | 'model' | 'bus' | 'vram' | 'vramDynamic' | 'driverVersion' | 'memoryTotal' | 'memoryUsed' | 'utilizationGpu' | 'temperatureGpu' | 'busAddress'
>;

const orNull = <T>(work: Promise<T>): Promise<T | null> => work.catch(() => null);
const figure = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);
const above0 = (value: unknown): number | null => figure(value) || null;

export function osProcessor(): OsProcessor {
  const threads = os.cpus();
  const mhz = threads.reduce((total, one) => total + one.speed, 0) / Math.max(1, threads.length);
  return { model: threads[0]?.model.trim() ?? '', threads: threads.length, mhz: above0(Math.round(mhz)) };
}

/** Everything Node alone can say, for when nothing else answers. */
export const nodeOnly = (node: OsProcessor): HardwareReading['cpu'] => ({
  model: tidyProcessor(node.model) || 'Processor',
  vendor: makerOf(null, node.model),
  cores: null,
  threads: node.threads,
  coreKinds: null,
  baseMhz: statedMhz(node.model),
  mhz: null,
  cacheBytes: null,
  temperature: null,
});

type Measured = { facts: CpuFacts | null; baseMhz: number | null; temperature: number | null };

export function otherProcessor(platform: Platform, node: OsProcessor, { facts, baseMhz, temperature }: Measured): HardwareReading['cpu'] {
  const base = nodeOnly(node);
  // Without an answer from the system, systeminformation counts threads as cores. The missing maker gives that away.
  const known = facts?.vendor || (platform !== 'linux' && facts?.manufacturer) ? facts : null;
  const cores = above0(known?.physicalCores);
  const performance = figure(known?.performanceCores) ?? 0;
  const efficiency = figure(known?.efficiencyCores) ?? 0;
  // Only a Mac counts the two kinds. Elsewhere systeminformation works them out from the threads.
  const mixed = platform === 'macos' && performance > 0 && efficiency > 0 && performance + efficiency === cores;
  return {
    ...base,
    vendor: base.vendor ?? makerOf(known?.manufacturer),
    cores: cores !== null && cores <= node.threads ? cores : null,
    coreKinds: mixed ? { performance, efficiency } : null,
    // Node's speed is the base speed on Windows and the speed now on Linux. A Mac with Apple silicon gives a made-up one.
    baseMhz: platform === 'windows' ? (node.mhz ?? base.baseMhz) : (baseMhz ?? base.baseMhz),
    mhz: platform === 'linux' ? node.mhz : null,
    cacheBytes: above0(known?.cache?.l3),
    temperature: platform === 'linux' ? temperature : null,
  };
}

export function otherGraphics(platform: Platform, found: readonly GpuFacts[]): Graphics[] {
  const seen = new Set<string>();
  return found
    .filter(({ busAddress }) => {
      if (!busAddress) return true;
      if (seen.has(busAddress)) return false;
      seen.add(busAddress);
      return true;
    })
    .map((card) => {
      const name = card.model || card.vendor || '';
      // On Windows systeminformation reads "unknown kind of memory" as shared memory, so there it says nothing.
      const builtIn = (platform !== 'windows' && card.vramDynamic) || (platform === 'macos' && card.bus === 'Built-In');
      // On Linux "Onboard" is also what a separate card gets without admin rights, so it says nothing.
      const kind = isVirtualName(`${card.vendor} ${name}`) ? 'virtual' : builtIn ? 'built-in' : card.bus === 'PCIe' ? 'separate' : null;
      const own = kind === 'separate' || kind === null;
      // The total comes from NVIDIA's own tool. The other figure is only the card's own memory on a separate card, and
      // on Linux it is the size of a window into that memory.
      const megabytes = above0(card.memoryTotal) ?? (kind === 'separate' && platform !== 'linux' ? above0(card.vram) : null);
      const used = figure(card.memoryUsed);
      const percent = figure(card.utilizationGpu);
      return {
        model: tidyGraphics(name) || 'Graphics',
        vendor: makerOf(card.vendor, name),
        kind,
        driver: card.driverVersion || null,
        memoryBytes: own && megabytes !== null ? Math.round(megabytes * MB) : null,
        memoryUsedBytes: own && used !== null ? Math.round(used * MB) : null,
        percent: percent === null ? null : Math.min(100, percent),
        temperature: above0(card.temperatureGpu),
        // systeminformation gives the fan as a share, not as turns per minute.
        fanRpm: null,
      };
    });
}

const lineOf = async (file: string): Promise<string> => (await orNull(readFile(file, 'utf8')))?.trim() ?? '';

/**
 * The sensor inside an Intel or AMD processor, from its own driver. Other sensors, such as the "thermal zone" of the
 * main board, are left alone: they do not say how warm the processor is.
 */
export async function processorHeat(folder = SENSORS): Promise<number | null> {
  for (const entry of (await orNull(readdir(folder))) ?? []) {
    const sensor = path.join(folder, entry);
    if (!['coretemp', 'k10temp', 'zenpower'].includes(await lineOf(path.join(sensor, 'name')))) continue;
    // Some AMD processors add a fixed amount to the first figure. The second is then the real one.
    const real = (await lineOf(path.join(sensor, 'temp2_label'))) === 'Tdie' ? 'temp2_input' : 'temp1_input';
    const degrees = Number(await lineOf(path.join(sensor, real))) / 1000;
    if (degrees > 0 && degrees < 150) return degrees;
  }
  return null;
}

/** macOS and Linux, and Windows when its own reader does not work. */
export class OtherHardware implements Hardware {
  private facts: Promise<{ cpu: CpuFacts | null; baseMhz: number | null }> | null = null;
  private graphics: Graphics[] | null = null;
  private graphicsAt = 0;
  /** Stays true once a card gave live figures, so that one failed reading does not end them. */
  private hasLiveGraphics = false;
  private readingGraphics: Promise<void> | null = null;

  constructor(private readonly platform: Platform) {}

  start(): void {}
  stop(): void {}
  problem(): Promise<string | null> {
    return Promise.resolve(null);
  }
  note(): string | null {
    return null;
  }

  async read(): Promise<HardwareReading> {
    this.facts ??= this.readFacts();
    if (this.isGraphicsDue()) {
      this.readingGraphics ??= this.readGraphics().finally(() => {
        this.readingGraphics = null;
      });
    }
    if (!this.graphics) await this.readingGraphics;
    const [{ cpu: facts, baseMhz }, temperature] = await Promise.all([this.facts, this.platform === 'linux' ? processorHeat() : null]);
    return { cpu: otherProcessor(this.platform, osProcessor(), { facts, baseMhz, temperature }), gpus: this.graphics ?? [] };
  }

  private isGraphicsDue(): boolean {
    if (!this.graphics) return true;
    // Without live figures the names are all there is, and they do not change.
    return this.hasLiveGraphics && Date.now() - this.graphicsAt > GRAPHICS_EVERY_MS;
  }

  private async readGraphics(): Promise<void> {
    const found = await orNull(gpu());
    this.graphics = otherGraphics(this.platform, found ?? []);
    this.hasLiveGraphics ||= this.graphics.some((card) => card.percent !== null || card.temperature !== null || card.memoryUsedBytes !== null);
    this.graphicsAt = Date.now();
  }

  private async readFacts(): Promise<{ cpu: CpuFacts | null; baseMhz: number | null }> {
    const [facts, kilohertz] = await Promise.all([orNull(cpu()), this.platform === 'linux' ? lineOf(BASE_SPEED) : '']);
    return { cpu: facts, baseMhz: above0(Math.round(Number(kilohertz) / 1000)) };
  }
}
