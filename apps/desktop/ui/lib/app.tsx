'use client';

import { createContext, use, useEffect, useState, useSyncExternalStore } from 'react';
import { BRAND, type AppState, type DeskmoodApi, type Result, type SettingsPatch, type Snapshot } from '@deskmood/core';
import { findApi } from './bridge';
import { createStore, type Store } from './store';

const StoreContext = createContext<Store | null>(null);

type Props = {
  children: React.ReactNode;
  /** Runs before the first request to the main process, so listeners are ready for its first question. */
  onConnect?: (api: DeskmoodApi) => () => void;
};

export function AppProvider({ children, onConnect }: Props) {
  const [store, setStore] = useState<Store | 'starting' | 'missing'>('starting');

  useEffect(() => {
    let stopped = false;
    let stop = () => {};
    void findApi().then((api) => {
      if (stopped) return;
      if (!api) return setStore('missing');
      const disconnect = onConnect?.(api);
      const created = createStore(api);
      stop = () => {
        disconnect?.();
        created.stop();
      };
      setStore(created);
    });
    return () => {
      stopped = true;
      stop();
    };
  }, [onConnect]);

  if (store === 'starting') return null;
  if (store === 'missing') {
    return <p className="p-10">This page is part of the {BRAND.name} app. Open the app to use it.</p>;
  }
  return (
    <StoreContext value={store}>
      <WhenReady store={store}>{children}</WhenReady>
    </StoreContext>
  );
}

function WhenReady({ store, children }: { store: Store; children: React.ReactNode }) {
  const ready = useSyncExternalStore(store.subscribe, () => store.getState() !== null);
  return ready ? children : null;
}

export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error('useStore needs AppProvider');
  return store;
}

export function useAppState(): AppState {
  const store = useStore();
  const state = useSyncExternalStore(store.subscribe, store.getState);
  if (!state) throw new Error('useAppState needs a loaded state');
  return state;
}

export function useHistory(): readonly Snapshot[] {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getHistory);
}

/** Runs a request and keeps its error for display next to the control that started it. */
export function useRun() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run<T>(job: () => Promise<Result<T>>): Promise<Result<T>> {
    setBusy(true);
    setError(null);
    const result = await job();
    setBusy(false);
    if (!result.ok) setError(result.error);
    return result;
  }
  return { run, error, busy };
}

export function useSave() {
  const store = useStore();
  const { run, error } = useRun();
  return { save: (patch: SettingsPatch) => run(() => store.save(patch)), error };
}

export function useNow(everyMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
