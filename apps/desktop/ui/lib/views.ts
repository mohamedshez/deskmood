import { useSyncExternalStore } from 'react';
import { BRAND } from '@deskmood/core';

export const VIEWS = ['home', 'looks', 'widgets', 'sounds', 'monitor', 'rules', 'settings'] as const;
export type View = (typeof VIEWS)[number];

export const VIEW_TEXT: Record<View, string> = {
  home: 'Home',
  looks: 'Looks',
  widgets: 'Widgets',
  sounds: 'Sounds',
  monitor: 'Monitor',
  rules: 'Rules',
  settings: 'Settings',
};

/** How the sidebar groups the pages. Every page is in exactly one group. */
export const VIEW_GROUPS: readonly { title: string | null; views: readonly View[] }[] = [
  { title: null, views: ['home'] },
  { title: 'Personalise', views: ['looks', 'widgets', 'sounds'] },
  { title: 'This computer', views: ['monitor', 'rules'] },
  { title: BRAND.name, views: ['settings'] },
];

/** The page is kept in the address, so listeners and history survive moving between pages. */
export const viewFromHash = (hash: string): View => VIEWS.find((v) => `#${v}` === hash) ?? 'home';

export const go = (view: View): void => {
  window.location.hash = view;
};

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

export const useView = (): View =>
  useSyncExternalStore(
    subscribe,
    () => viewFromHash(window.location.hash),
    () => 'home',
  );
