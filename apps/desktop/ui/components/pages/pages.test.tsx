import type { ComponentProps, ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, test, vi } from 'vitest';
import { defaultSettings, findLook, type AppState, type DeskmoodApi, type Look, type Result, type Rule, type Settings } from '@deskmood/core';
import { copyOf, newLook, withLook } from '../../lib/looks';
import { applyPatch } from '../../lib/patch';
import { newRule } from '../../lib/rules';
import { createStore, type Store } from '../../lib/store';
import { RuleEditor } from '../rule-editor';
import { Updates } from '../settings/updates';
import { Sidebar } from '../sidebar';
import { StatusLines } from '../status-lines';
import { Home } from './home';
import { Looks } from './looks';
import { Rules } from './rules';

/** Pages drawn as text, with the real store. Icon buttons are kept by label so that a test can press them. */
const page = vi.hoisted(() => ({
  store: null as unknown,
  buttons: new Map<string, () => unknown>(),
  offer: null as { text: string; undo: () => Promise<unknown> } | null,
}));

vi.mock('../../lib/app', () => {
  const store = () => page.store as Store;
  const useRun = () => ({ run: <T,>(job: () => Promise<Result<T>>) => job(), error: null, busy: false });
  return {
    useStore: store,
    useAppState: () => store().getState(),
    useHistory: () => [],
    useRun,
    useSave: () => ({ save: store().save, error: null }),
  };
});
vi.mock('../undo', () => ({ useUndo: () => (offer: typeof page.offer) => void (page.offer = offer) }));
vi.mock('../look-canvas', () => ({ LookCanvas: () => null, screenShape: () => '16 / 9' }));
vi.mock('../controls', async (original) => ({
  ...(await original<typeof import('../controls')>()),
  IconButton: ({ label, onClick }: ComponentProps<'button'> & { label: string }) => {
    page.buttons.set(label, onClick as () => unknown);
    return null;
  },
}));

const ok: Result = { ok: true, value: undefined };
const nothing: AppState['effects'] = { lookId: null, widgetsHidden: false, soundsMuted: false, activeRules: [] };
const recorded = { recordedAt: '2026-12-03T14:20:00.000Z', canRestoreWallpaper: true };
const night: AppState['effects'] = { ...nothing, lookId: 'night-mail', activeRules: [{ id: 'r', name: 'Late evening' }] };

/** Opens the app with these settings. As in the main process, a saved array replaces the old one. */
async function open(settings: Partial<Settings>, rest: Partial<AppState> = {}): Promise<Store> {
  let state = { platform: 'macos', capabilities: [], osName: '', problem: null, original: null, effects: nothing, ...rest } as unknown as AppState;
  const all = { ...defaultSettings(), ...settings };
  const currentLook = findLook(state.effects.lookId ?? all.activeLookId, all.customLooks) ?? null;
  state = { ...state, settings: all, currentLook, ...rest };
  const store = createStore({
    getState: async () => state,
    onState: () => () => {},
    onSnapshot: () => () => {},
    updateSettings: async (patch) => {
      state = { ...state, settings: applyPatch(state.settings, patch) };
      return ok;
    },
  } as Partial<DeskmoodApi> as DeskmoodApi);
  page.store = store;
  await vi.waitFor(() => expect(store.getState()).not.toBeNull());
  return store;
}

const settingsOf = (store: Store) => store.getState()!.settings;
const draw = (element: ReactElement) => renderToStaticMarkup(element).replaceAll('&#x27;', "'");

async function remove(element: ReactElement, name: string) {
  draw(element);
  page.buttons.get(`Delete ${name}`)!();
  await vi.waitFor(() => expect(page.offer).not.toBeNull());
}

beforeEach(() => {
  page.buttons.clear();
  page.offer = null;
});

const look = (name: string): Look => ({ ...newLook(), name });
const rule = (name: string, lookId: string | null = null): Rule => ({ ...newRule(), name, then: { ...newRule().then, lookId, hideWidgets: true } });

test('undoing a deleted look keeps everything done since', async () => {
  const [a, b, c] = [look('A'), look('B'), look('C')];
  const store = await open({ customLooks: [a, b], favourites: [a.id, 'ferry'] });
  await remove(<Looks />, 'A');
  expect(settingsOf(store)).toMatchObject({ customLooks: [b], favourites: ['ferry'] });

  const edited = { ...b, name: 'B again' };
  await store.save({ customLooks: withLook(withLook(settingsOf(store).customLooks, edited), c) });
  await store.save({ favourites: ['ferry', c.id] });

  expect(await page.offer!.undo()).toEqual(ok);
  expect(settingsOf(store).customLooks).toEqual([a, edited, c]);
  expect(settingsOf(store).favourites).toEqual([a.id, 'ferry', c.id]);
});

test('undoing a deleted look does not add it twice, or make it a favourite when it was not one', async () => {
  const [a, b] = [look('A'), look('B')];
  const store = await open({ customLooks: [b, a], favourites: ['ferry'] });
  await remove(<Looks />, 'A');
  // A backup restored in the meantime can bring the look back first.
  await store.save({ customLooks: [{ ...a, name: 'A from the backup' }] });
  await page.offer!.undo();
  expect(settingsOf(store).customLooks.map((l) => l.name)).toEqual(['A from the backup']);
  expect(settingsOf(store).favourites).toEqual(['ferry']);
});

test('undoing a deleted rule keeps everything done since', async () => {
  const [a, b, c, d] = [rule('A'), rule('B'), rule('C'), rule('D')];
  const store = await open({ rules: [a, b, c] });
  await remove(<Rules />, 'B');
  expect(settingsOf(store).rules).toEqual([a, c]);

  const off = { ...a, enabled: false };
  await store.save({ rules: [c, off, d] });
  expect(await page.offer!.undo()).toEqual(ok);
  expect(settingsOf(store).rules).toEqual([c, b, off, d]);
});

test('with your own picture, a look chosen by a rule is not called your picture', async () => {
  const picture = '/Users/someone/harbour.jpg';
  await open({ picture, activeLookId: 'marshal' }, { effects: night, original: recorded });
  expect(draw(<Home />)).toContain('Chosen by a rule');
  expect(draw(<Home />)).not.toContain('harbour.jpg');
  expect(draw(<Looks />)).not.toContain('The wallpaper is');
  expect(draw(<Looks />)).toMatch(/harbour\.jpg.*comes back when the rule ends/);

  await open({ picture, activeLookId: 'marshal' }, { original: recorded });
  expect(draw(<Home />)).toContain('Colours only. The wallpaper is your picture, harbour.jpg.');
  expect(draw(<Looks />)).toMatch(/The wallpaper is .*harbour\.jpg/);
});

test('your own picture stays the wallpaper during a rule when looks may not change the wallpaper', async () => {
  const apply = { wallpaper: false, systemAppearance: false };
  await open({ picture: '/Users/someone/harbour.jpg', apply }, { effects: night, original: recorded });
  expect(draw(<Home />)).toContain('Chosen by a rule. Colours only. The wallpaper is your picture, harbour.jpg.');
  expect(draw(<Looks />)).toMatch(/The wallpaper is .*harbour\.jpg/);
});

test('a rule whose look was taken off the desktop does not cover your picture or your look', async () => {
  const picture = '/Users/someone/harbour.jpg';
  // The original was put back during the rule, and then a picture was chosen.
  await open({ picture }, { effects: night, original: recorded, currentLook: null });
  expect(draw(<Looks />)).toMatch(/The wallpaper is .*harbour\.jpg/);
  expect(draw(<Looks />)).not.toContain('comes back');

  await open({ activeLookId: 'marshal' }, { effects: night, original: recorded, currentLook: findLook('marshal', [])! });
  expect(draw(<Home />)).toContain('On your desktop now');
  expect(draw(<Home />)).not.toContain('Chosen by a rule');
});

test('the desktop is only called your own when nothing on it was changed', async () => {
  await open({});
  expect(draw(<Home />)).toContain('Your desktop is still your own.');

  await open({ picture: '/Users/someone/harbour.jpg' }, { original: recorded });
  expect(draw(<Home />)).not.toContain('still your own');
  expect(draw(<Home />)).toContain('No look is applied.');

  // The look in use was deleted, and its wallpaper is still there.
  await open({}, { original: recorded });
  expect(draw(<Home />)).not.toContain('still your own');
  expect(draw(<Home />)).not.toContain('Pick your first look');
  expect(draw(<Home />)).toContain('No look is applied.');
});

test('the rule editor shows a deleted look, so it can be changed to no change', async () => {
  const select = (html: string) => html.match(/<select[^>]*>(?:(?!<\/select>).)*no change.*?<\/select>/)?.[0] ?? '';
  const gone = rule('A', copyOf(look('Gone')).id);
  await open({ rules: [gone] });
  expect(select(draw(<RuleEditor start={gone} onClose={() => {}} />))).toMatch(/<option [^>]*selected=""[^>]*>a look that was deleted</);

  await open({});
  const plain = select(draw(<RuleEditor start={rule('A')} onClose={() => {}} />));
  expect(plain).toMatch(/<option [^>]*selected=""[^>]*>no change</);
  expect(plain).not.toContain('deleted');
});

test('the pause message does not promise that the look stays, because a rule’s look goes', async () => {
  await open({ paused: true, activeLookId: 'ferry' });
  expect(draw(<StatusLines />)).toContain('Everything is paused.');
  expect(draw(<StatusLines />)).not.toContain('Your look stays');
  expect(draw(<StatusLines />)).toContain('No rule chooses your look.');
});

test('the version is shown in the sidebar and beside the update check, before anything is pressed', async () => {
  await open({}, { version: '0.1.1' });
  expect(draw(<Sidebar view="home" />)).toContain('Version 0.1.1');
  expect(draw(<Updates />)).toContain('Version 0.1.1');
});
