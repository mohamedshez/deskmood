import type { AppState, DeskmoodApi, Result, SettingsPatch, Snapshot } from '@deskmood/core';
import { addSnapshot } from './history';
import { applyPatch } from './patch';

export type Store = {
  api: DeskmoodApi;
  subscribe(listener: () => void): () => void;
  getState(): AppState | null;
  getHistory(): readonly Snapshot[];
  /** Shows the change at once, then settles on what the main process says. */
  save(patch: SettingsPatch): Promise<Result>;
  stop(): void;
};

export function createStore(api: DeskmoodApi): Store {
  const listeners = new Set<() => void>();
  const pending = new Map<number, SettingsPatch>();
  let saved: AppState | null = null;
  let shown: AppState | null = null;
  let history: readonly Snapshot[] = [];
  let nextPatch = 0;

  const refresh = () => {
    shown = saved && { ...saved, settings: [...pending.values()].reduce(applyPatch, saved.settings) };
    for (const listener of listeners) listener();
  };
  const receive = (state: AppState) => {
    saved = state;
    refresh();
  };

  const stopState = api.onState(receive);
  const stopSnapshots = api.onSnapshot((snapshot) => {
    history = addSnapshot(history, snapshot);
    for (const listener of listeners) listener();
  });
  void api.getState().then(receive);

  return {
    api,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getState: () => shown,
    getHistory: () => history,
    async save(patch) {
      const id = nextPatch++;
      pending.set(id, patch);
      refresh();
      const result = await api.updateSettings(patch);
      // The new state may have arrived before or after this answer, so ask once more before letting go.
      if (result.ok) saved = await api.getState();
      pending.delete(id);
      refresh();
      return result;
    },
    stop() {
      stopState();
      stopSnapshots();
      listeners.clear();
    },
  };
}
