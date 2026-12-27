import os from 'node:os';
import type { Platform, Snapshot } from '@deskmood/core';
import { battery, cpuTemperature, fsSize, graphics, mem, networkStats } from 'systeminformation';
import { CpuMeter } from './cpu';

const EVERY_MS = 2000;
/** Disks, battery, graphics and temperature change slowly, and reading them starts other programs. */
const SLOW_EVERY_MS = 15_000;
const MIN_DISK_BYTES = 1024 ** 3;

type Slow = Pick<Snapshot, 'gpus' | 'disks' | 'battery'> & { temperature: number | null };
type Disk = { fs: string; mount: string; size: number; used: number; available: number };

const figure = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const orNull = <T>(work: Promise<T>): Promise<T | null> => work.catch(() => null);

/** The disks a person would recognise, without the hidden parts each system adds. */
export function visibleDisks(disks: readonly Disk[], platform: Platform): Snapshot['disks'] {
  return disks
    .filter(({ fs, mount, size }) => {
      if (size < MIN_DISK_BYTES) return false;
      if (platform === 'macos') return mount === '/' || mount.startsWith('/Volumes/');
      if (platform === 'linux') return fs.startsWith('/dev/') && !fs.startsWith('/dev/loop') && !/^\/(boot|snap|var\/snap)/.test(mount);
      return true;
    })
    .map(({ mount, size, available }) => ({
      name: mount === '/' ? 'System disk' : mount.replace(/^\/Volumes\//, ''),
      // On a Mac the parts share one space, so what is left says more than what this part uses.
      usedBytes: Math.max(0, size - available),
      totalBytes: size,
    }));
}

export async function readBattery(): Promise<{ percent: number; charging: boolean } | null> {
  const first = (await orNull(battery()))?.[0];
  const percent = figure(first?.percent);
  return first && percent !== null ? { percent, charging: first.isCharging } : null;
}

/** Reads the figures while someone is looking at them, and stops when nobody is. */
export class Snapshots {
  latest: Snapshot | null = null;
  private timer: NodeJS.Timeout | null = null;
  private reading: Promise<Snapshot> | null = null;
  private slow: Slow | null = null;
  private slowAt = 0;
  private slowReading = false;
  private graphicsReported = true;
  private readonly cpu = new CpuMeter();

  constructor(
    private readonly platform: Platform,
    private readonly onBattery: () => boolean,
    private readonly publish: (snapshot: Snapshot) => void,
  ) {
    this.cpu.percent();
  }

  setWanted(wanted: boolean): void {
    if (wanted === (this.timer !== null)) return;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      return;
    }
    const tick = () => {
      if (!this.reading) void this.read().then((snapshot) => this.timer && this.publish(snapshot));
    };
    this.timer = setInterval(tick, EVERY_MS);
    tick();
  }

  /** Callers that arrive during a reading share it, so readings never overlap. */
  read(): Promise<Snapshot> {
    this.reading ??= this.gather().finally(() => {
      this.reading = null;
    });
    return this.reading;
  }

  private async gather(): Promise<Snapshot> {
    if (!this.slow) this.slow = await this.readSlow();
    else if (Date.now() - this.slowAt > SLOW_EVERY_MS && !this.slowReading) void this.refreshSlow();
    const [memory, network] = await Promise.all([this.readMemory(), orNull(networkStats())]);
    const { temperature, ...slow } = this.slow;
    const cores = os.cpus();
    this.latest = {
      at: Date.now(),
      cpu: { model: cores[0]?.model.trim() ?? 'Processor', percent: this.cpu.percent(), temperature, cores: cores.length },
      memory,
      ...slow,
      network: { downBytesPerSecond: figure(network?.[0]?.rx_sec), upBytesPerSecond: figure(network?.[0]?.tx_sec) },
      uptimeSeconds: Math.round(os.uptime()),
    };
    return this.latest;
  }

  private async refreshSlow(): Promise<void> {
    this.slowReading = true;
    this.slow = await this.readSlow().finally(() => {
      this.slowReading = false;
    });
  }

  private async readSlow(): Promise<Slow> {
    const gpus = await this.readGraphics();
    const [disks, power, heat] = await Promise.all([orNull(fsSize()), readBattery(), orNull(cpuTemperature())]);
    this.slowAt = Date.now();
    return {
      gpus,
      disks: visibleDisks(disks ?? [], this.platform),
      battery: power && { ...power, onBattery: this.onBattery() },
      // Some computers answer 0 when they have no sensor to read.
      temperature: figure(heat?.main) || null,
    };
  }

  private async readGraphics(): Promise<Snapshot['gpus']> {
    if (!this.graphicsReported && this.slow) return this.slow.gpus;
    const found = await orNull(graphics());
    const gpus = (found?.controllers ?? []).map((gpu) => ({
      model: gpu.model || gpu.vendor || 'Graphics',
      percent: figure(gpu.utilizationGpu),
      temperature: figure(gpu.temperatureGpu),
    }));
    // This is the slowest reading. Without live figures the names are all there is, and they do not change.
    this.graphicsReported = gpus.some((gpu) => gpu.percent !== null || gpu.temperature !== null);
    return gpus;
  }

  private async readMemory(): Promise<Snapshot['memory']> {
    // On a Mac "free" leaves out memory that is only holding a cache, which makes every Mac look full.
    const active = this.platform === 'macos' ? figure((await orNull(mem()))?.active) : null;
    return { usedBytes: active ?? os.totalmem() - os.freemem(), totalBytes: os.totalmem() };
  }
}
