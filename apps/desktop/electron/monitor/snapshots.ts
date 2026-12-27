import os from 'node:os';
import type { Platform, Snapshot } from '@deskmood/core';
import { battery, fsSize, mem, networkStats } from 'systeminformation';
import { ThreadMeter } from './cpu';
import { hardwareFor, type Hardware } from './hardware';

const EVERY_MS = 2000;
/** Disks and battery change slowly, and reading them starts other programs. */
const SLOW_EVERY_MS = 15_000;
const MIN_DISK_BYTES = 1024 ** 3;

type Slow = Pick<Snapshot, 'disks' | 'battery'>;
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
  private readonly cpu = new ThreadMeter();

  constructor(
    private readonly platform: Platform,
    private readonly onBattery: () => boolean,
    private readonly publish: (snapshot: Snapshot) => void,
    private readonly hardware: Hardware = hardwareFor(platform),
  ) {
    this.cpu.read();
  }

  setWanted(wanted: boolean): void {
    if (wanted === (this.timer !== null)) return;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.hardware.stop();
      return;
    }
    this.hardware.start();
    const tick = () => {
      if (!this.reading) void this.read().then((snapshot) => this.timer && this.publish(snapshot));
    };
    this.timer = setInterval(tick, EVERY_MS);
    tick();
  }

  /** Callers that arrive during a reading share it, so readings never overlap. */
  read(): Promise<Snapshot> {
    this.reading ??= this.withHardware(() => this.gather()).finally(() => {
      this.reading = null;
    });
    return this.reading;
  }

  /** For the self-test: what is wrong with reading the hardware, or null, what is missing, and the figures. */
  checkHardware(ms: number): Promise<{ problem: string | null; note: string | null; snapshot: Snapshot }> {
    return this.withHardware(async () => {
      const problem = await this.hardware.problem(ms);
      // Collected here, while the reader still runs, because the live figures end with it.
      return { problem, note: this.hardware.note(), snapshot: await this.gather() };
    });
  }

  /** A single reading, while nobody is looking, starts the hardware reader only for itself. */
  private async withHardware<T>(work: () => Promise<T>): Promise<T> {
    if (!this.timer) this.hardware.start();
    try {
      return await work();
    } finally {
      if (!this.timer) this.hardware.stop();
    }
  }

  private async gather(): Promise<Snapshot> {
    if (!this.slow) this.slow = await this.readSlow();
    else if (Date.now() - this.slowAt > SLOW_EVERY_MS && !this.slowReading) void this.refreshSlow();
    const [memory, network, { cpu, gpus }] = await Promise.all([this.readMemory(), orNull(networkStats()), this.hardware.read()]);
    this.latest = {
      at: Date.now(),
      cpu: { ...cpu, ...this.cpu.read() },
      gpus,
      memory,
      ...this.slow,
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
    const [disks, power] = await Promise.all([orNull(fsSize()), readBattery()]);
    this.slowAt = Date.now();
    return { disks: visibleDisks(disks ?? [], this.platform), battery: power && { ...power, onBattery: this.onBattery() } };
  }

  private async readMemory(): Promise<Snapshot['memory']> {
    // On a Mac "free" leaves out memory that is only holding a cache, which makes every Mac look full.
    const active = this.platform === 'macos' ? figure((await orNull(mem()))?.active) : null;
    return { usedBytes: active ?? os.totalmem() - os.freemem(), totalBytes: os.totalmem() };
  }
}
