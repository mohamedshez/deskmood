import { expect, test, vi } from 'vitest';
import { defaultSettings, type AppState, type DeskmoodApi, type Result, type SettingsPatch } from '@deskmood/core';
import { applyPatch } from './patch';
import { createStore } from './store';

const ok: Result = { ok: true, value: undefined };

/** Only the parts of the bridge the store uses. */
function fakeApi(update: (patch: SettingsPatch) => Promise<Result>) {
  let state = { settings: defaultSettings() } as AppState;
  let tell: (state: AppState) => void = () => {};
  const api = {
    getState: async () => state,
    onState: (listener: (state: AppState) => void) => {
      tell = listener;
      return () => {};
    },
    onSnapshot: () => () => {},
    updateSettings: update,
  } as Partial<DeskmoodApi> as DeskmoodApi;
  const send = (patch: SettingsPatch) => {
    state = { ...state, settings: applyPatch(state.settings, patch) };
    tell(state);
  };
  return { api, send };
}

test('a patch changes only what it names', () => {
  const before = defaultSettings();
  const after = applyPatch(before, { widgets: { clock: { opacity: 0.5 } }, sounds: { cues: { hourly: { volume: 0.2 } } } });
  expect(after.widgets.clock).toEqual({ ...before.widgets.clock, opacity: 0.5 });
  expect(after.widgets.note).toEqual(before.widgets.note);
  expect(after.sounds.cues.hourly).toEqual({ ...before.sounds.cues.hourly, volume: 0.2 });
  expect(after.sounds.volume).toBe(before.sounds.volume);
  expect(after.apply).toEqual(before.apply);
});

test('a change shows at once and stays when it is saved', async () => {
  const fake = fakeApi(async (patch) => {
    fake.send(patch);
    return ok;
  });
  const store = createStore(fake.api);
  await vi.waitFor(() => expect(store.getState()).not.toBeNull());
  const saving = store.save({ paused: true });
  expect(store.getState()?.settings.paused).toBe(true);
  expect(await saving).toEqual(ok);
  expect(store.getState()?.settings.paused).toBe(true);
});

test('a refused change goes back, and the reason is passed on', async () => {
  const refused: Result = { ok: false, error: 'The disk is full.' };
  const store = createStore(fakeApi(async () => refused).api);
  await vi.waitFor(() => expect(store.getState()).not.toBeNull());
  const saving = store.save({ paused: true });
  expect(store.getState()?.settings.paused).toBe(true);
  expect(await saving).toEqual(refused);
  expect(store.getState()?.settings.paused).toBe(false);
});

test('news from elsewhere does not undo a change still being saved', async () => {
  let finish: (result: Result) => void = () => {};
  const fake = fakeApi(() => new Promise((resolve) => (finish = resolve)));
  const store = createStore(fake.api);
  await vi.waitFor(() => expect(store.getState()).not.toBeNull());
  const saving = store.save({ note: 'Milk' });
  fake.send({ clock24h: false });
  expect(store.getState()?.settings).toMatchObject({ note: 'Milk', clock24h: false });
  fake.send({ note: 'Milk' });
  finish(ok);
  await saving;
  expect(store.getState()?.settings).toMatchObject({ note: 'Milk', clock24h: false });
});
