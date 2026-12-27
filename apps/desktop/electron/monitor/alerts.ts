import type { Effects, Settings, SoundEvent, SoundRequest } from '@deskmood/core';

const LOW_BATTERY_PERCENT = 20;
const BUSY_PERCENT = 90;
const BUSY_FOR_MS = 30_000;
const BUSY_REST_MS = 10 * 60_000;

/** The sound to play for an event, or null when the settings or a rule keep it silent. */
export function soundFor(settings: Settings, effects: Pick<Effects, 'soundsMuted'>, event: SoundEvent): SoundRequest | null {
  const cue = settings.sounds.cues[event];
  if (!settings.sounds.enabled || !cue.enabled || effects.soundsMuted) return null;
  return { event, cue, volume: settings.sounds.volume };
}

/** True once each time the battery runs down to 20 percent. Plugging in arms it again. */
export class LowBattery {
  private told = false;

  check(percent: number | null, onBattery: boolean): boolean {
    if (!onBattery) this.told = false;
    if (percent === null || !onBattery || this.told || percent > LOW_BATTERY_PERCENT) return false;
    this.told = true;
    return true;
  }
}

/** True after 30 seconds above 90 percent, at most every 10 minutes. */
export class BusyCpu {
  private since: number | null = null;
  private toldAt = Number.NEGATIVE_INFINITY;

  check(percent: number | null, now: number): boolean {
    if (percent === null || percent <= BUSY_PERCENT) {
      this.since = null;
      return false;
    }
    this.since ??= now;
    if (now - this.since < BUSY_FOR_MS || now - this.toldAt < BUSY_REST_MS) return false;
    this.toldAt = now;
    return true;
  }
}

/** True once at the start of each hour. Waking the computer later in the hour stays silent. */
export class Hourly {
  private lastHour: number | null = null;

  check(now: Date): boolean {
    const hour = now.getHours();
    const changed = this.lastHour !== null && this.lastHour !== hour;
    this.lastHour = hour;
    return changed && now.getMinutes() === 0;
  }
}
