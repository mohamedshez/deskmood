import { conditionHolds, defaultSettings, type Facts, type Settings } from '@deskmood/core';
import { describe, expect, it, vi } from 'vitest';
import { BusyCpu, Hourly, LowBattery, soundFor } from './alerts';
import { CpuMeter, SteadyCpu, ThreadMeter } from './cpu';
import { visibleDisks } from './snapshots';
import { Watch } from './watch';

it('measures processor use between two readings', () => {
  const times = [{ busy: 0, total: 0 }, { busy: 50, total: 200 }, { busy: 50, total: 200 }];
  const meter = new CpuMeter(() => times.shift() ?? { busy: 0, total: 0 });
  expect([meter.percent(), meter.percent(), meter.percent()]).toEqual([null, 25, null]);
});

it('measures each thread, and starts again when their number changes', () => {
  const idle = { busy: 0, total: 0 };
  const readings = [[idle, idle], [{ busy: 100, total: 100 }, { busy: 0, total: 100 }], [idle]];
  const meter = new ThreadMeter(() => readings.shift() ?? []);
  expect(meter.read()).toEqual({ percent: null, threadPercents: [] });
  expect(meter.read()).toEqual({ percent: 50, threadPercents: [100, 0] });
  expect(meter.read()).toEqual({ percent: null, threadPercents: [] });
});

describe('SteadyCpu', () => {
  const holds = (readings: (number | null)[], percent: number) => {
    const steady = new SteadyCpu();
    return readings.map((reading) => conditionHolds({ type: 'cpu-above', percent }, { now: new Date(), apps: null, onBattery: null, cpuPercent: steady.next(reading), idleMinutes: null }));
  };

  it('needs two readings above to start and two below to stop', () => {
    expect(holds([90, 90, 20, 90, 20, 20], 80)).toEqual([false, true, true, true, true, false]);
    expect(holds([20, 90, 20, 90, 90], 80)).toEqual([false, false, false, false, true]);
  });

  it('works for every limit a rule may use, at the same time', () => {
    const readings = [10, 40, 60, 95, 30, 85, 5, 5];
    for (const limit of [20, 50, 80]) {
      let on = false;
      const expected = readings.map((reading, index) => {
        const before = readings[index - 1];
        if (before !== undefined && reading > limit && before > limit) on = true;
        if (before !== undefined && reading <= limit && before <= limit) on = false;
        return on;
      });
      expect(holds(readings, limit)).toEqual(expected);
    }
  });

  it('knows nothing after a failed reading', () => {
    expect(holds([90, 90, null, 90, 90], 80)).toEqual([false, true, false, false, true]);
  });
});

describe('alerts', () => {
  it('announces a low battery once until it is plugged in', () => {
    const low = new LowBattery();
    expect([low.check(21, true), low.check(20, true), low.check(15, true), low.check(15, false), low.check(15, true), low.check(null, true)]).toEqual([false, true, false, false, true, false]);
  });

  it('announces a busy processor after 30 seconds, at most every 10 minutes', () => {
    const busy = new BusyCpu();
    const s = 1000;
    expect([busy.check(95, 0), busy.check(95, 29 * s), busy.check(95, 30 * s), busy.check(95, 60 * s), busy.check(95, 631 * s)]).toEqual([false, false, true, false, true]);
    expect([busy.check(50, 1300 * s), busy.check(95, 1301 * s), busy.check(95, 1320 * s)]).toEqual([false, false, false]);
  });

  it('strikes at the hour, but not at the start or after waking late', () => {
    const hourly = new Hourly();
    const at = (time: string) => hourly.check(new Date(`2026-05-01T${time}`));
    expect([at('09:00:02'), at('09:59:58'), at('10:00:03'), at('10:00:08'), at('13:20:00'), at('14:00:01')]).toEqual([false, false, true, false, false, true]);
  });

  it('plays a sound only when everything allows it', () => {
    const settings = defaultSettings();
    settings.sounds.enabled = true;
    settings.sounds.cues.hourly.enabled = true;
    const muted = (soundsMuted: boolean) => soundFor(settings, { soundsMuted }, 'hourly');
    expect(muted(false)).toEqual({ event: 'hourly', cue: settings.sounds.cues.hourly, volume: settings.sounds.volume });
    expect(muted(true)).toBeNull();
    settings.sounds.enabled = false;
    expect(muted(false)).toBeNull();
  });
});

describe('Watch', () => {
  const setUp = (change: (settings: Settings) => void = () => undefined) => {
    const settings = defaultSettings();
    change(settings);
    const facts: Facts[] = [];
    const event = vi.fn();
    const runningApps = vi.fn(async () => ['Editor']);
    const readings = [90, 90, 90];
    const watch = new Watch(
      { settings: () => settings, runningApps, idleSeconds: () => 90, onBattery: () => true, batteryPercent: async () => 10, cpu: { percent: () => readings.shift() ?? null } },
      { facts: (next) => facts.push(next), event },
    );
    return { settings, facts, event, runningApps, watch };
  };
  const appRule = (settings: Settings) => {
    settings.rules = [{ id: 'a', name: 'Work', enabled: true, match: 'all', when: [{ type: 'app-running', name: 'Editor' }], then: { lookId: null, hideWidgets: true, muteSounds: false, pauseEffects: false } }];
  };

  it('lists programs only while a rule asks for them', async () => {
    const idle = setUp();
    await idle.watch.tick();
    expect(idle.runningApps).not.toHaveBeenCalled();
    expect(idle.facts[0]).toMatchObject({ apps: null, idleMinutes: 1.5, onBattery: true });
    const busy = setUp(appRule);
    await busy.watch.tick();
    expect(busy.facts[0]?.apps).toEqual(['Editor']);
  });

  it('keeps the last list when reading fails once', async () => {
    const { watch, runningApps, facts } = setUp(appRule);
    await watch.tick();
    runningApps.mockRejectedValueOnce(new Error('No answer'));
    await watch.tick();
    expect(facts[1]?.apps).toEqual(['Editor']);
  });

  it('does not count a settings change as another processor reading', async () => {
    const { watch, facts } = setUp();
    await watch.tick();
    await watch.recheck();
    expect(facts.map((f) => f.cpuPercent)).toEqual([null, null]);
    await watch.tick();
    expect(facts[2]?.cpuPercent).toBe(90);
  });

  it('announces a low battery only when that sound is on', async () => {
    const off = setUp();
    await off.watch.tick();
    expect(off.event).not.toHaveBeenCalled();
    const on = setUp((settings) => {
      settings.sounds.enabled = true;
      settings.sounds.cues['battery-low'].enabled = true;
    });
    await on.watch.tick();
    expect(on.event).toHaveBeenCalledExactlyOnceWith('battery-low');
  });
});

it('shows only disks a person would recognise', () => {
  const disk = (fs: string, mount: string, size = 500e9) => ({ fs, mount, size, used: 1, available: 200e9 });
  const names = (disks: Parameters<typeof visibleDisks>[0], platform: 'macos' | 'windows' | 'linux') => visibleDisks(disks, platform).map(({ name }) => name);
  expect(names([disk('/dev/disk3s1', '/'), disk('/dev/disk3s6', '/System/Volumes/VM'), disk('/dev/disk5', '/Volumes/Backup')], 'macos')).toEqual(['System disk', 'Backup']);
  expect(names([disk('/dev/nvme0n1p2', '/'), disk('tmpfs', '/run'), disk('/dev/loop3', '/snap/core/1'), disk('/dev/nvme0n1p1', '/boot/efi')], 'linux')).toEqual(['System disk']);
  expect(names([disk('C:', 'C:'), disk('D:', 'D:', 0)], 'windows')).toEqual(['C:']);
  expect(visibleDisks([disk('C:', 'C:')], 'windows')[0]).toEqual({ name: 'C:', usedBytes: 300e9, totalBytes: 500e9 });
});
