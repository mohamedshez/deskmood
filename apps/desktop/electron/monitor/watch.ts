import type { Facts, Settings, SoundEvent } from '@deskmood/core';
import { BusyCpu, Hourly, LowBattery } from './alerts';
import { CpuMeter, SteadyCpu } from './cpu';

const EVERY_MS = 5000;
const BATTERY_EVERY_MS = 60_000;

type Sources = {
  settings: () => Settings;
  runningApps: () => Promise<string[]>;
  idleSeconds: () => number;
  onBattery: () => boolean;
  batteryPercent: () => Promise<number | null>;
  cpu?: Pick<CpuMeter, 'percent'>;
};
type Listeners = { facts: (facts: Facts) => void; event: (event: SoundEvent) => void };

/** Looks at the computer every five seconds: for rules, and for the sounds that announce something. */
export class Watch {
  private readonly cpu: Pick<CpuMeter, 'percent'>;
  private readonly steadyCpu = new SteadyCpu();
  private readonly busy = new BusyCpu();
  private readonly lowBattery = new LowBattery();
  private readonly hourly = new Hourly();
  private batteryAt = Number.NEGATIVE_INFINITY;
  private apps: string[] | null = null;
  private steady: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly sources: Sources,
    private readonly listeners: Listeners,
  ) {
    this.cpu = sources.cpu ?? new CpuMeter();
  }

  /** Resolves after the first look, whether or not it worked. */
  async start(): Promise<void> {
    this.timer = setInterval(() => void this.tick(), EVERY_MS);
    await this.tick().catch(() => undefined);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const cpu = this.cpu.percent();
      this.steady = this.steadyCpu.next(cpu);
      if (this.busy.check(cpu, now.getTime())) this.listeners.event('cpu-busy');
      if (this.hourly.check(now)) this.listeners.event('hourly');
      await this.checkBattery(now.getTime());
      await this.readApps();
      this.listeners.facts(this.facts(now));
    } finally {
      this.running = false;
    }
  }

  /** After a settings change: the same facts again, without counting as another processor reading. */
  async recheck(now = new Date()): Promise<void> {
    if (this.apps === null) await this.readApps();
    this.listeners.facts(this.facts(now));
  }

  private facts(now: Date): Facts {
    return {
      now,
      apps: this.apps,
      onBattery: this.sources.onBattery(),
      cpuPercent: this.steady,
      idleMinutes: this.sources.idleSeconds() / 60,
    };
  }

  private async readApps(): Promise<void> {
    const { paused, rules } = this.sources.settings();
    const needed = !paused && rules.some((rule) => rule.enabled && rule.when.some((condition) => condition.type === 'app-running'));
    // One failed reading keeps the last list, so a rule does not switch off and on again.
    this.apps = needed ? await this.sources.runningApps().catch(() => this.apps) : null;
  }

  private async checkBattery(now: number): Promise<void> {
    const { sounds } = this.sources.settings();
    const onBattery = this.sources.onBattery();
    if (!onBattery) this.lowBattery.check(null, false);
    if (!onBattery || !sounds.enabled || !sounds.cues['battery-low'].enabled || now - this.batteryAt < BATTERY_EVERY_MS) return;
    this.batteryAt = now;
    if (this.lowBattery.check(await this.sources.batteryPercent(), onBattery)) this.listeners.event('battery-low');
  }
}
