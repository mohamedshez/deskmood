import type { AppState } from '@deskmood/core';

/** The one countdown timer. */
export class Countdown {
  value: AppState['timer'] = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly finished: () => void) {}

  start(minutes: number): void {
    this.stop();
    this.value = { endsAt: Date.now() + minutes * 60_000, minutes };
    this.timer = setTimeout(() => this.check(), minutes * 60_000);
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.value = null;
  }

  /** Also called on every regular check, because the system may hold timers back while it sleeps. */
  check(): void {
    if (!this.value) return;
    const left = this.value.endsAt - Date.now();
    if (left > 0) {
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.check(), left);
      return;
    }
    this.stop();
    this.finished();
  }
}
