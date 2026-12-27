import { defaultSettings } from '@deskmood/core';
import { describe, expect, it } from 'vitest';
import { mergeSettings } from './merge';

const errorOf = (patch: unknown) => {
  const result = mergeSettings(defaultSettings(), patch);
  return result.ok ? null : result.error;
};

describe('mergeSettings', () => {
  it('changes one deep value and leaves its neighbours alone', () => {
    const current = defaultSettings();
    current.widgets.clock.x = 40;
    const result = mergeSettings(current, { widgets: { clock: { enabled: true } } });
    if (!result.ok) throw new Error(result.error);
    expect(result.value.widgets.clock).toEqual({ ...current.widgets.clock, enabled: true });
    expect(result.value.widgets.system).toEqual(current.widgets.system);
    expect(current.widgets.clock.enabled).toBe(false);
  });

  it('replaces lists instead of joining them', () => {
    const current = defaultSettings();
    const rule = { id: 'a', name: 'Evening', enabled: true, match: 'all' as const, when: [{ type: 'on-battery' as const }], then: { lookId: null, hideWidgets: true, muteSounds: false, pauseEffects: false } };
    const first = mergeSettings(current, { rules: [rule] });
    if (!first.ok) throw new Error(first.error);
    expect(first.value.rules).toHaveLength(1);
    const second = mergeSettings(first.value, { rules: [] });
    expect(second.ok && second.value.rules).toEqual([]);
  });

  it('can set a value to null, and ignores undefined', () => {
    const current = defaultSettings();
    current.widgets.note.x = 12;
    const result = mergeSettings(current, { widgets: { note: { x: null, y: undefined } } });
    expect(result.ok && result.value.widgets.note.x).toBeNull();
    expect(result.ok && result.value.widgets.note.y).toBe(current.widgets.note.y);
  });

  it('refuses values outside their limits', () => {
    expect(errorOf({ widgets: { clock: { scale: 9 } } })).toMatch(/^That change was not saved\. widgets\.clock\.scale/);
  });

  it.each([
    ['unknown key', { nonsense: true }],
    ['unknown nested key', { widgets: { clock: { nonsense: true } } }],
    ['unknown widget', { widgets: { weather: { enabled: true } } }],
    ['schema version', { version: 2 }],
    ['active look, which has its own call', { activeLookId: 'x' }],
    ['picture path, which only a file dialog may set', { picture: '/etc/hosts' }],
    ['prototype', JSON.parse('{"__proto__": {"paused": true}}')],
    ['list', []],
    ['null', null],
  ])('refuses a patch with: %s', (_, patch) => {
    expect(errorOf(patch)).toMatch(/^That change was not/);
  });
});
