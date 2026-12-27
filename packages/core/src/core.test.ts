import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_LOOKS,
  PATTERNS,
  bands,
  conditionHolds,
  contrast,
  defaultSettings,
  drawLook,
  findLook,
  lookSchema,
  readableOn,
  resolveEffects,
  settingsSchema,
  type Facts,
  type Painter,
  type Rule,
} from './index';

const facts = (over: Partial<Facts> = {}): Facts => ({
  now: new Date(2026, 11, 28, 23, 0), // a Monday
  apps: [],
  onBattery: false,
  cpuPercent: 10,
  idleMinutes: 0,
  ...over,
});
const rule = (over: Partial<Rule> = {}): Rule => ({
  id: 'r',
  name: 'Rule',
  enabled: true,
  match: 'all',
  when: [{ type: 'on-battery' }],
  then: { lookId: null, hideWidgets: false, muteSounds: false, pauseEffects: false },
  ...over,
});

describe('settings', () => {
  it('starts with every effect off', () => {
    const s = defaultSettings();
    expect(s.activeLookId).toBeNull();
    expect(Object.values(s.widgets).some((w) => w.enabled)).toBe(false);
    expect(s.sounds.enabled).toBe(false);
    expect(s.launchAtLogin).toBe(false);
  });
  it('fills in fields missing from an older file', () => {
    const s = settingsSchema.parse({ version: 1, widgets: { clock: { enabled: true } } });
    expect(s.widgets.clock).toMatchObject({ enabled: true, opacity: 1 });
    expect(s.widgets.hud.enabled).toBe(false);
    expect(s.sounds.cues.hourly.voice).toBe('chime');
  });
  it('rejects a colour that is not a hex value', () => {
    expect(lookSchema.safeParse({ ...BUILT_IN_LOOKS[0], base: 'url(x)' }).success).toBe(false);
  });
});

describe('looks', () => {
  it('are valid, unique and cover every pattern', () => {
    for (const l of BUILT_IN_LOOKS) expect(lookSchema.safeParse(l).success).toBe(true);
    expect(new Set(BUILT_IN_LOOKS.map((l) => l.id)).size).toBe(BUILT_IN_LOOKS.length);
    expect(new Set(BUILT_IN_LOOKS.map((l) => l.pattern))).toEqual(new Set(PATTERNS));
  });
  it('always get readable text', () => {
    for (const l of BUILT_IN_LOOKS)
      for (const c of [l.base, ...l.stripes]) expect(contrast(c, readableOn(c))).toBeGreaterThanOrEqual(4.5);
  });
  it('returns undefined for a deleted look', () => expect(findLook('gone')).toBeUndefined());
});

describe('drawLook', () => {
  const recorder = () => {
    const calls: unknown[] = [];
    const target: Record<string, unknown> = {};
    const g = new Proxy(target, {
      get: (_, k) => (...a: unknown[]) => calls.push([k, ...a]),
      set: (_, k, v) => (calls.push([k, v]), true),
    });
    return { g: g as unknown as Painter, calls };
  };
  it('uses every colour of the look, balances save and restore, and repeats exactly', () => {
    for (const look of BUILT_IN_LOOKS) {
      const [a, b] = [recorder(), recorder()];
      drawLook(a.g, look, 1920, 1080);
      drawLook(b.g, look, 1920, 1080);
      expect(a.calls).toEqual(b.calls);
      const text = JSON.stringify(a.calls);
      for (const c of [look.base, ...look.stripes]) expect(text).toContain(c);
      expect(text).not.toContain('null'); // NaN and Infinity become null
      expect(a.calls[0]).toEqual(['save']);
      expect(a.calls.at(-1)).toEqual(['restore']);
    }
  });
  it('keeps stripes apart', () => {
    const [one, two] = bands(BUILT_IN_LOOKS[0]!, 100);
    expect(two!.from).toBeGreaterThan(one!.to);
  });
});

describe('rules', () => {
  const night = { type: 'time', from: '22:00', to: '07:00', days: [1] } as const;
  it('handles a range that crosses midnight, counted from the day it began', () => {
    const c = { ...night, days: [...night.days] };
    expect(conditionHolds(c, facts())).toBe(true); // Monday 23:00
    expect(conditionHolds(c, facts({ now: new Date(2026, 11, 29, 6, 59) }))).toBe(true); // Tuesday 06:59
    expect(conditionHolds(c, facts({ now: new Date(2026, 11, 29, 7, 0) }))).toBe(false);
    expect(conditionHolds(c, facts({ now: new Date(2026, 11, 28, 6, 0) }))).toBe(false); // Sunday's night
  });
  it('matches programs whatever the case or ending', () => {
    const c = { type: 'app-running', name: 'Steam' } as const;
    expect(conditionHolds(c, facts({ apps: ['steam.exe'] }))).toBe(true);
    expect(conditionHolds(c, facts({ apps: ['steamwebhelper'] }))).toBe(false);
  });
  it('never matches on something it cannot read', () => {
    const unknown = facts({ apps: null, onBattery: null, cpuPercent: null, idleMinutes: null });
    expect(conditionHolds({ type: 'on-battery' }, unknown)).toBe(false);
    expect(conditionHolds({ type: 'cpu-above', percent: 1 }, unknown)).toBe(false);
    expect(conditionHolds({ type: 'idle', minutes: 1 }, unknown)).toBe(false);
  });
  it('lets the first rule choose the look and adds up the rest', () => {
    const then = { lookId: null, hideWidgets: false, muteSounds: false, pauseEffects: false };
    const e = resolveEffects(
      {
        paused: false,
        rules: [
          rule({ id: 'a', then: { ...then, muteSounds: true } }),
          rule({ id: 'b', then: { ...then, lookId: 'tarmac' } }),
          rule({ id: 'c', then: { ...then, lookId: 'ferry' } }),
          rule({ id: 'd', enabled: false, then: { ...then, hideWidgets: true } }),
        ],
      },
      facts({ onBattery: true }),
    );
    expect(e).toMatchObject({ lookId: 'tarmac', soundsMuted: true, widgetsHidden: false });
    expect(e.activeRules.map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
  it('passes over a rule whose look was deleted, so a lower rule can choose', () => {
    const then = { lookId: null, hideWidgets: false, muteSounds: false, pauseEffects: false };
    const own = { ...BUILT_IN_LOOKS[0]!, id: 'custom-a' };
    const rules = [
      rule({ id: 'a', then: { ...then, lookId: 'custom-a', muteSounds: true } }),
      rule({ id: 'b', then: { ...then, lookId: 'night-mail' } }),
    ];
    const effects = (customLooks: (typeof own)[], list = rules) => resolveEffects({ paused: false, rules: list, customLooks }, facts({ onBattery: true }));
    expect(effects([own]).lookId).toBe('custom-a');
    expect(effects([])).toMatchObject({ lookId: 'night-mail', soundsMuted: true });
    expect(effects([], rules.slice(0, 1)).lookId).toBeNull();
  });
  it('pausing silences everything and ignores rules', () => {
    const e = resolveEffects({ paused: true, rules: [rule({ then: { lookId: 'ferry', hideWidgets: false, muteSounds: false, pauseEffects: false } })] }, facts({ onBattery: true }));
    expect(e).toEqual({ lookId: null, widgetsHidden: true, soundsMuted: true, activeRules: [] });
  });
});
