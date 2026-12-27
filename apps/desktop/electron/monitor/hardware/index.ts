import type { Platform } from '@deskmood/core';
import { nodeOnly, OtherHardware, osProcessor } from './other';
import type { Hardware, HardwareReading } from './types';
import { windowsGraphics, windowsProcessor } from './windows-facts';
import { WindowsReader } from './windows-reader';

export type { Hardware, HardwareReading } from './types';

/** Long enough for most computers. A slower one shows the names a moment later. */
const FIRST_WAIT_MS = 5000;

export class WindowsHardware implements Hardware {
  private waited = false;

  constructor(
    private readonly reader = new WindowsReader(),
    private readonly fallback: Pick<Hardware, 'read'> = new OtherHardware('windows'),
  ) {}

  start(): void {
    this.reader.start();
  }

  stop(): void {
    this.reader.stop();
  }

  async read(): Promise<HardwareReading> {
    if (!this.waited) {
      await this.reader.until(() => this.reader.facts !== null, FIRST_WAIT_MS);
      this.waited = true;
    }
    const { facts, live, gaveUp } = this.reader;
    if (facts) return { cpu: windowsProcessor(facts, live, osProcessor()), gpus: windowsGraphics(facts, live) };
    if (gaveUp) return this.fallback.read();
    return { cpu: nodeOnly(osProcessor()), gpus: [] };
  }

  async problem(ms: number): Promise<string | null> {
    const answered = await this.reader.until(() => this.reader.facts !== null && this.reader.live !== null, ms);
    if (answered) return null;
    const got = this.reader.facts ? 'The Windows reader gave names but no live figures.' : 'The Windows reader gave nothing.';
    return [got, this.reader.lastProblem].filter(Boolean).join(' ');
  }

  note(): string | null {
    const { facts } = this.reader;
    return facts && !facts.direct ? `Some graphics details are missing: ${facts.note ?? 'no reason given'}` : null;
  }
}

export const hardwareFor = (platform: Platform): Hardware => (platform === 'windows' ? new WindowsHardware() : new OtherHardware(platform));
