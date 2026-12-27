import { expect, test } from 'vitest';
import { DEFAULT_LOOK, defaultSettings, type Rule } from '@deskmood/core';
import { conditionText, effectsText, ruleSentence } from './describe';
import { clock, countdown, diskSize, duration, fileName, rate } from './format';
import { matching } from './search';

const rule: Rule = {
  id: 'r',
  name: 'Meetings',
  enabled: true,
  match: 'any',
  when: [{ type: 'app-running', name: 'Zoom' }, { type: 'on-battery' }],
  then: { lookId: DEFAULT_LOOK.id, hideWidgets: true, muteSounds: false, pauseEffects: false },
};

test('a rule reads as a sentence', () => {
  expect(ruleSentence(rule, [])).toBe(
    `When Zoom is running or the computer is on battery, change the look to ${DEFAULT_LOOK.name} and hide widgets.`,
  );
  expect(ruleSentence({ ...rule, then: { ...rule.then, lookId: 'gone', hideWidgets: false } }, [])).toContain('a look that was deleted');
});

test('days are named the way people say them', () => {
  const on = (days: number[]) => conditionText({ type: 'time', from: '09:00', to: '17:00', days });
  expect(on([])).toBe('it is between 09:00 and 17:00');
  expect(on([5, 1, 3, 2, 4])).toMatch(/on weekdays$/);
  expect(on([0, 6])).toMatch(/at the weekend$/);
  expect(on([1, 3])).toMatch(/on Monday or Wednesday$/);
});

test('the rules in effect are named with what they do, but not while paused', () => {
  const effects = { lookId: null, widgetsHidden: true, soundsMuted: true, activeRules: [{ id: 'r', name: 'Meetings' }] };
  const settings = defaultSettings();
  expect(effectsText({ effects, settings })).toBe('The rule “Meetings” is in effect: widgets are hidden and sounds are muted.');
  expect(effectsText({ effects, settings: { ...settings, paused: true } })).toBeNull();
  expect(effectsText({ effects: { ...effects, activeRules: [] }, settings })).toBeNull();
});

test('the clock handles midnight and noon', () => {
  const at = (h: number) => new Date(2026, 0, 1, h, 5);
  expect(clock(at(0), false)).toEqual({ time: '12:05', suffix: 'am' });
  expect(clock(at(12), false)).toEqual({ time: '12:05', suffix: 'pm' });
  expect(clock(at(0), true)).toEqual({ time: '00:05', suffix: '' });
});

test('figures use the units each system shows', () => {
  expect(diskSize(1024 ** 4, 'windows')).toBe('1 TB');
  expect(diskSize(994e9, 'macos')).toBe('994 GB');
  expect(rate(999)).toBe('999 B/s');
  expect(rate(645_000)).toBe('645 kB/s');
  expect(rate(2_600_000)).toBe('2.6 MB/s');
  expect(duration(3 * 86_400 + 4 * 3600)).toBe('3 d 4 h');
  expect(countdown(25 * 60_000)).toBe('25:00');
  expect(countdown(3_661_000)).toBe('1:01:01');
  expect(countdown(-5)).toBe('00:00');
});

test('file names are shown without their folders', () => {
  expect(fileName('C:\\Users\\someone\\backup.json')).toBe('backup.json');
  expect(fileName('/home/someone/backup.json')).toBe('backup.json');
});

test('search needs every word and puts matching starts first', () => {
  const items = ['Apply Ferry', 'Rules', 'Open the ferry folder', 'Ferry times'].map((label) => ({ label, group: 'Look' }));
  expect(matching(items, 'ferry').map((i) => i.label)).toEqual(['Ferry times', 'Apply Ferry', 'Open the ferry folder']);
  expect(matching(items, 'fer app').map((i) => i.label)).toEqual(['Apply Ferry']);
  expect(matching(items, '  ')).toHaveLength(4);
});
