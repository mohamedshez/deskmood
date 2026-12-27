import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defaultSettings, type AppState } from '@deskmood/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { autostartEntry } from './autostart';
import { Countdown } from './countdown';
import { reportText } from './report';
import { selfTestFile, writeSelfTest } from './self-test';
import { tempFolder } from './testing/folder';

it('escapes the program path in the login entry', () => {
  expect(autostartEntry('/opt/Some App/app')).toContain('\nExec="/opt/Some App/app" --ozone-platform=x11 --hidden\n');
  expect(autostartEntry('/opt/100%/$a"b')).toContain('\nExec="/opt/100%%/\\\\$a\\\\"b" --ozone-platform=x11 --hidden\n');
});

it('keeps names, notes and paths out of the report', () => {
  const settings = { ...defaultSettings(), note: 'SECRET note', picture: '/Users/SECRET/a.png' };
  settings.rules = [{ id: 'a', name: 'SECRET rule', enabled: true, match: 'all', when: [{ type: 'app-running', name: 'SECRET app' }], then: { lookId: null, hideWidgets: true, muteSounds: false, pauseEffects: false } }];
  const state: AppState = {
    version: '1.0.0',
    platform: 'macos',
    osName: 'macOS 15',
    settings,
    effects: { lookId: null, widgetsHidden: false, soundsMuted: false, activeRules: [{ id: 'a', name: 'SECRET rule' }] },
    currentLook: null,
    capabilities: [],
    original: null,
    timer: null,
    arranging: false,
    dataFolder: '/Users/SECRET/data',
    problem: 'Could not open /Users/SECRET/a.png',
  };
  const text = reportText(state, { arch: 'arm64', electron: '1', screens: [{ width: 1440, height: 900, scale: 2 }], packaged: true });
  expect(text).not.toContain('SECRET');
  expect(text).toContain('- Rules: 1, in effect: 1');
  expect(text).toContain('Screens: 1440x900 at 2x');
});

describe('Countdown', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('finishes once, also when the system held the timer back', () => {
    const finished = vi.fn();
    const countdown = new Countdown(finished);
    countdown.start(1);
    vi.setSystemTime(Date.now() + 61_000);
    countdown.check();
    vi.runAllTimers();
    expect(finished).toHaveBeenCalledOnce();
    expect(countdown.value).toBeNull();
  });

  it('starts again from the new length and can be stopped', () => {
    const finished = vi.fn();
    const countdown = new Countdown(finished);
    countdown.start(1);
    countdown.start(5);
    vi.advanceTimersByTime(4 * 60_000);
    expect(finished).not.toHaveBeenCalled();
    countdown.stop();
    vi.runAllTimers();
    expect(finished).not.toHaveBeenCalled();
  });
});

it('writes the self-test report and answers with an exit code', () => {
  expect(selfTestFile(['app', '--self-test=/a b/report.json'])).toBe('/a b/report.json');
  expect(selfTestFile(['app', '--hidden'])).toBeNull();
  const file = path.join(tempFolder(), 'report.json');
  const good = { name: 'a', ok: true, detail: '' };
  expect(writeSelfTest(file, '1.0.0', [good])).toBe(0);
  expect(writeSelfTest(file, '1.0.0', [good, { ...good, ok: false }])).toBe(1);
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ ok: false, version: '1.0.0' });
  expect(writeSelfTest(file, '1.0.0', [])).toBe(1);
});
