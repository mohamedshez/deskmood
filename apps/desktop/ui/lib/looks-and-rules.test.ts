import { expect, test } from 'vitest';
import { BUILT_IN_LOOKS, DEFAULT_LOOK, VOICES, contrast, findLook, lookSchema } from '@deskmood/core';
import { accentFor } from './accent';
import { copyOf, lookProblem, newLook, toggleFavourite, withLook } from './looks';
import { exampleRules, move, newRule, ruleProblem } from './rules';
import { VOICE_PARTIALS } from './voices';
import { widgetPaint } from './widget-paint';

test('widget text and bars can be read in every built-in look, and before one is chosen', () => {
  for (const look of [...BUILT_IN_LOOKS, null]) {
    const { base, ink, mark } = widgetPaint(look);
    expect(contrast(ink, base), look?.name).toBeGreaterThanOrEqual(4.5);
    expect(contrast(mark, base), look?.name).toBeGreaterThanOrEqual(3);
  }
});

test('the accent stands out in both themes for every built-in look', () => {
  for (const look of [...BUILT_IN_LOOKS, null]) {
    expect(contrast(accentFor(look, 'light'), '#F0F1EE'), look?.name).toBeGreaterThanOrEqual(3);
    expect(contrast(accentFor(look, 'dark'), '#202326'), look?.name).toBeGreaterThanOrEqual(3);
  }
});

test('copies and new looks are valid and have their own id', () => {
  const copy = copyOf({ ...DEFAULT_LOOK, name: 'x'.repeat(40) });
  expect(lookSchema.safeParse(copy).success).toBe(true);
  expect(copy.id).not.toBe(DEFAULT_LOOK.id);
  expect(lookProblem(newLook())).toBeNull();
  expect(lookProblem({ ...newLook(), name: '' })).toMatch(/name/);
});

test('saving a look replaces it in place or adds it', () => {
  const a = newLook();
  const b = newLook();
  expect(withLook([a, b], { ...a, name: 'New' }).map((l) => l.name)).toEqual(['New', b.name]);
  expect(withLook([a], b)).toEqual([a, b]);
});

test('a favourite turns on and off', () => {
  expect(toggleFavourite({ favourites: ['a'] }, 'b')).toEqual(['a', 'b']);
  expect(toggleFavourite({ favourites: ['a', 'b'] }, 'a')).toEqual(['b']);
});

test('the ready-made rules are valid on every system and use looks that exist', () => {
  for (const platform of ['macos', 'windows', 'linux'] as const) {
    const rules = exampleRules(platform);
    expect(rules).toHaveLength(3);
    for (const rule of rules) {
      expect(ruleProblem(rule), rule.name).toBeNull();
      if (rule.then.lookId) expect(findLook(rule.then.lookId)).toBeDefined();
    }
  }
});

test('an unfinished rule says what is missing', () => {
  expect(ruleProblem(newRule())).toMatch(/name/);
  expect(ruleProblem({ ...newRule(), name: 'A' })).toMatch(/at least one thing/);
  expect(ruleProblem({ ...newRule(), name: 'A', when: [{ type: 'app-running', name: ' ' }] })).toMatch(/program/);
});

test('rules move one place', () => {
  expect(move(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b']);
  expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
});

test('every voice is short, and quiet enough not to distort', () => {
  for (const voice of VOICES) {
    const partials = VOICE_PARTIALS[voice];
    expect(partials.reduce((sum, p) => sum + p.gain, 0), voice).toBeLessThanOrEqual(1);
    for (const p of partials) {
      expect((p.at ?? 0) + p.length, voice).toBeLessThanOrEqual(2);
      expect(p.attack ?? 0.008, voice).toBeGreaterThan(0);
    }
  }
});
