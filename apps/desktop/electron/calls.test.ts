import { describe, expect, it, vi } from 'vitest';
import { answer, isRole, type Calls } from './calls';
import { done } from './result';

/** Every call answers with its own name, so a test can see which one ran. */
const setUp = () => {
  const ran = vi.fn();
  const calls = new Proxy({} as Calls, {
    get: (_, name) => async (...args: unknown[]) => {
      ran(name, ...args);
      return done;
    },
  });
  return { calls, ran };
};
const REFUSED = { ok: false, error: 'This window may not do that.' };

describe('answer', () => {
  it('runs a known call from the control window', async () => {
    const { calls, ran } = setUp();
    expect(await answer(calls, 'control', 'applyLook', ['look-1'])).toEqual({ ok: true });
    expect(ran).toHaveBeenCalledExactlyOnceWith('applyLook', 'look-1');
  });

  it.each(['nonsense', 'constructor', '__proto__', 'toString', 'onState', 7, null])('refuses the call %s', async (method) => {
    const { calls, ran } = setUp();
    expect(await answer(calls, 'control', method, [])).toEqual(REFUSED);
    expect(ran).not.toHaveBeenCalled();
  });

  it.each([
    ['saveWallpaper', ['../private', '1920x1080']],
    ['saveWallpaper', [null, '99999x99999']],
    ['applyGalleryPhoto', ['../private']],
    ['applyGalleryPhoto', ['unknown']],
    ['applyLook', []],
    ['applyLook', [{}]],
    ['applyLook', ['a', 'b']],
    ['resetWidgetPosition', ['weather']],
    ['startTimer', [0]],
    ['startTimer', [Number.NaN]],
    ['openLink', ['https://example.com']],
    ['updateSettings', ['paused']],
  ])('refuses %s with %j', async (method, args) => {
    const { calls, ran } = setUp();
    expect(await answer(calls, 'control', method, args)).toMatchObject({ ok: false, error: expect.stringMatching(/not understood/) });
    expect(ran).not.toHaveBeenCalled();
  });

  it('allows only the control window to apply a bundled photograph', async () => {
    const { calls, ran } = setUp();
    expect(await answer(calls, 'clock', 'applyGalleryPhoto', ['earthrise'])).toEqual(REFUSED);
    expect(await answer(calls, 'control', 'applyGalleryPhoto', ['earthrise'])).toMatchObject({ ok: true });
    expect(ran).toHaveBeenCalledExactlyOnceWith('applyGalleryPhoto', 'earthrise');
  });

  it('lets a widget change only what it shows', async () => {
    const { calls } = setUp();
    expect(await answer(calls, 'clock', 'getState', [])).toEqual({ ok: true });
    expect(await answer(calls, 'clock', 'startTimer', [5])).toEqual(REFUSED);
    expect(await answer(calls, 'timer', 'startTimer', [5])).toEqual({ ok: true });
    expect(await answer(calls, 'timer', 'quit', [])).toEqual(REFUSED);
    expect(await answer(calls, 'note', 'updateSettings', [{ note: 'milk' }])).toEqual({ ok: true });
    expect(await answer(calls, 'note', 'updateSettings', [{ note: 'milk', paused: true }])).toMatchObject({ ok: false });
  });

  it('turns an unexpected failure into an answer', async () => {
    const { calls } = setUp();
    const failing = { ...calls, listApps: async () => Promise.reject(new Error('It broke')) } as Calls;
    expect(await answer(failing, 'control', 'listApps', [])).toEqual({ ok: false, error: 'It broke' });
  });
});

it('knows its windows', () => {
  expect(['control', 'clock', 'hud', 'weather', ''].map(isRole)).toEqual([true, true, true, false, false]);
});
