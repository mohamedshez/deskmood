import { describe, expect, it } from 'vitest';
import { resolveEffects } from '@deskmood/core';
import { EXAMPLES, factsFor, type Moment } from './example-rules';

const run = (...moments: Moment[]) =>
  resolveEffects({ rules: EXAMPLES.map(({ rule }) => rule), paused: false }, factsFor(new Set(moments)));

describe('the example rules', () => {
  it('do nothing until a moment is switched on', () => {
    expect(run()).toEqual({ lookId: null, widgetsHidden: false, soundsMuted: false, activeRules: [] });
  });
  it('do what their sentences say', () => {
    expect(run('evening')).toMatchObject({ lookId: 'night-mail', widgetsHidden: false, soundsMuted: true });
    expect(run('call')).toMatchObject({ lookId: null, widgetsHidden: true, soundsMuted: true });
    expect(run('battery')).toMatchObject({ lookId: null, widgetsHidden: true, soundsMuted: true });
  });
});
