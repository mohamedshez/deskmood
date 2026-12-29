import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BUILT_IN_LOOKS, type Look } from '@deskmood/core';
import { describe, expect, it } from 'vitest';
import { picture } from '../os/types';
import { tempFolder } from '../testing/folder';
import { FakeSystem, pngOf } from '../testing/system';
import { Desktop, SUPERSEDED } from './desktop';
import { Drawings } from './drawings';
import { FakeScreens } from './fake-screens';
import { OriginalStore } from './original';

const [first, second] = BUILT_IN_LOOKS as [Look, Look, ...Look[]];
const of = (look: Look) => ({ look, picture: null });
const NOTHING = { look: null, picture: null };
const all = { wallpaper: true, systemAppearance: true };

function setUp() {
  const folder = tempFolder();
  const mine = path.join(folder, 'mine.jpg');
  writeFileSync(mine, 'mine');
  mkdirSync(path.join(folder, 'drawings'));
  const system = new FakeSystem(picture(mine));
  const drawings = new Drawings(path.join(folder, 'drawings'));
  const original = new OriginalStore(folder, drawings.folder);
  /** Drawings finish only when the test says so. */
  const pending: { look: Look; finish: () => void }[] = [];
  let screen = { width: 100, height: 50 };
  const open = () =>
    new Desktop({
      folder,
      system,
      original,
      drawings,
      size: () => screen,
      render: (look) => new Promise((resolve) => pending.push({ look, finish: () => resolve(pngOf(100, 50)) })),
    });
  const finish = (index: number) => pending[index]?.finish();
  return { folder, mine, system, drawings, original, pending, open, finish, resize: () => (screen = { width: 200, height: 100 }) };
}

describe('Desktop', () => {
  it('drops an older drawing that finishes after a newer choice', async () => {
    const { open, system, finish, drawings } = setUp();
    const desktop = open();
    const old = desktop.show(of(first), all);
    const newer = desktop.show(of(second), all);
    finish(1);
    expect(await newer).toEqual({ ok: true, value: null });
    finish(0);
    expect(await old).toEqual({ ok: false, error: SUPERSEDED });
    expect(system.wallpapersSet).toHaveLength(1);
    expect(readdirSync(drawings.folder)).toHaveLength(1);
    expect(system.appearance.mode).toBe(second.mode);
  });

  it('does not draw over an original that was put back meanwhile', async () => {
    const { open, system, finish, mine } = setUp();
    const desktop = open();
    const show = desktop.show(of(first), all);
    await desktop.restore(NOTHING);
    finish(0);
    expect(await show).toEqual({ ok: false, error: SUPERSEDED });
    expect(system.wallpaper).toEqual(picture(mine));
  });

  it('follows a target once, also after a restart, and again when the screen changes', async () => {
    const { open, pending, finish, resize } = setUp();
    const desktop = open();
    const shown = desktop.follow(of(first), all);
    finish(0);
    expect(await shown).toEqual({ ok: true, value: null });
    expect(await desktop.follow(of(first), all)).toBeNull();
    expect(await open().follow(of({ ...first, name: 'Renamed' }), all)).toBeNull();
    resize();
    const again = desktop.follow(of(first), all);
    expect(pending).toHaveLength(2);
    finish(1);
    await again;
  });

  it('goes back to the original when nothing is chosen any more', async () => {
    const { open, finish, system, original, mine } = setUp();
    const desktop = open();
    const shown = desktop.follow(of(first), all);
    finish(0);
    await shown;
    expect(original.summary).not.toBeNull();
    await desktop.follow(NOTHING, all);
    expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file: mine }]);
    expect(original.summary).toBeNull();
  });

  it('changes nothing when the current desktop cannot be recorded', async () => {
    const { open, finish, system } = setUp();
    system.refuses = true;
    const shown = open().show(of(first), all);
    finish(0);
    expect(await shown).toMatchObject({ ok: false, error: expect.stringContaining('nothing was changed') });
    expect(system.wallpapersSet).toEqual([]);
    expect(system.appearancesSet).toEqual([]);
  });

  it('leaves alone what it may not change', async () => {
    const { open, system, pending } = setUp();
    await open().show(of(first), { wallpaper: false, systemAppearance: true });
    expect(pending).toEqual([]);
    expect(system.wallpapersSet).toEqual([]);
    expect(system.appearancesSet).toHaveLength(1);
  });
});

/** A desktop whose drawings are ready at once. */
function ready<S extends FakeSystem>(makeSystem: (file: (name: string) => string) => S) {
  const folder = tempFolder();
  const file = (name: string) => {
    const made = path.join(folder, name);
    writeFileSync(made, name);
    return made;
  };
  const system = makeSystem(file);
  const drawings = new Drawings(path.join(folder, 'drawings'));
  const open = () => {
    const original = new OriginalStore(folder, drawings.folder);
    const size = () => ({ width: 100, height: 50 });
    return { original, desktop: new Desktop({ folder, system, original, drawings, size, render: async () => pngOf(100, 50) }) };
  };
  return { folder, file, system, drawings, open, ...open() };
}

const light = BUILT_IN_LOOKS.find((look) => look.mode === 'light') as Look;
const dark = BUILT_IN_LOOKS.find((look) => look.mode === 'dark') as Look;
const onlyMode = { wallpaper: false, systemAppearance: true };
const onlyWallpaper = { wallpaper: true, systemAppearance: false };

describe('wallpaper chosen outside Deskmood', () => {
  const single = () => ready((make) => new FakeSystem(picture(make('original.jpg'))));

  it('does not overwrite a manual choice if the OS temporarily loses display IDs', async () => {
    const { desktop, system } = ready((make) => new FakeScreens({ A: make('a.jpg') }));
    await desktop.show(of(light), all);
    system.shows.set('A', '/chosen.jpg');
    const read = system.getWallpaper.bind(system);
    system.getWallpaper = async () => picture('/chosen.jpg');
    expect((await desktop.restore(NOTHING)).ok).toBe(false);
    expect(system.wallpapersSet).toHaveLength(1);
    system.getWallpaper = read;
    expect((await desktop.restore(NOTHING)).ok).toBe(true);
    expect(system.shows.get('A')).toBe('/chosen.jpg');
  });

  it('recognises a replacement at the same path after a restart', async () => {
    const { desktop, system, file, open } = single();
    const reused = file('wallpaper.jpg');
    await desktop.show({ look: null, picture: reused }, all);
    writeFileSync(reused, 'a completely different picture');
    const later = open().desktop;
    await later.follow({ ...of(dark), fromRule: true }, all);
    await later.restore(NOTHING);
    expect(system.wallpapersSet).toHaveLength(1);
    expect(system.wallpaper).toEqual(picture(reused));
  });

  it('rechecks after the system finishes asking for permission', async () => {
    const { desktop, system } = single();
    await desktop.show(of(light), onlyWallpaper);
    const set = system.setAppearance.bind(system);
    system.setAppearance = async (mode) => {
      await set(mode);
      system.wallpaper = picture('/manual.jpg');
    };
    await desktop.follow({ ...of(dark), fromRule: true }, all);
    expect(system.wallpaper).toEqual(picture('/manual.jpg'));
    expect(system.wallpapersSet).toHaveLength(1);
  });

  it('refreshes only the changed restore point on explicit reapply', async () => {
    const { desktop, system, open, file } = ready((make) => new FakeScreens({ A: make('a.jpg'), B: make('b.jpg') }));
    const b = system.shows.get('B');
    await desktop.show(of(light), all);
    const a = file('manual.jpg');
    system.shows.set('A', a);
    await desktop.show(of(dark), all);
    expect(system.shows.get('A')).not.toBe(a);
    await open().desktop.restore(NOTHING);
    expect(Object.fromEntries(system.shows)).toEqual({ A: a, B: b });
  });

  it('keeps a manual picture through a rule, restart, restore and later rule', async () => {
    const { desktop, system, file, open } = single();
    await desktop.show(of(light), all);
    const chosen = picture(file('holiday.jpg'));
    system.wallpaper = chosen;
    expect((await desktop.follow({ ...of(dark), fromRule: true }, all))?.ok).toBe(true);
    expect(system.appearance.mode).toBe('dark');
    expect(system.wallpaper).toEqual(chosen);
    const later = open().desktop;
    expect((await later.restore(NOTHING)).ok).toBe(true);
    expect(system.appearance.mode).toBe('light');
    await open().desktop.follow({ ...of(dark), fromRule: true }, all);
    expect(system.wallpapersSet).toHaveLength(1);
    expect(system.wallpaper).toEqual(chosen);
  });

  it('detects an earlier custom photo reselected outside the app', async () => {
    const { desktop, system, file, open } = single();
    const photo = file('photo.jpg');
    await desktop.show({ look: null, picture: photo }, all);
    await desktop.show(of(dark), all);
    system.wallpaper = picture(photo);
    expect((await open().desktop.restore(NOTHING)).ok).toBe(true);
    expect(system.wallpaper).toEqual(picture(photo));
    expect(system.wallpapersSet).toHaveLength(2);
  });

  it('makes the newer wallpaper the restore point after an explicit choice', async () => {
    const { desktop, system, file, open } = single();
    await desktop.show(of(dark), all);
    const newer = picture(file('new.jpg'));
    system.wallpaper = newer;
    const custom = file('custom.jpg');
    expect((await desktop.show({ look: null, picture: custom }, all)).ok).toBe(true);
    expect(system.wallpaper).toEqual(picture(custom));
    await open().desktop.restore(NOTHING);
    expect(system.wallpaper).toEqual(newer);
  });

  it('checks after a resize drawing finishes and removes an unused drawing', async () => {
    const { open, system, finish, resize, drawings } = setUp();
    const desktop = open();
    const initial = desktop.show(of(first), all);
    finish(0);
    await initial;
    resize();
    const resized = desktop.follow(of(first), all);
    system.wallpaper = picture('/manual.jpg');
    finish(1);
    expect((await resized)?.ok).toBe(true);
    expect(system.wallpaper).toEqual(picture('/manual.jpg'));
    expect(readdirSync(drawings.folder)).toHaveLength(1);
  });

  it('leaves a new solid colour or changed dark variant alone', async () => {
    for (const colour of [true, false]) {
      const { desktop, system } = single();
      await desktop.show(of(light), all);
      const changed = colour ? { ...picture(''), pictures: [{ kind: 'colour' as const }] }
        : { ...system.wallpaper, pictures: [...system.wallpaper.pictures, ...picture('/dark.jpg').pictures] };
      system.wallpaper = changed;
      await desktop.follow({ ...of(dark), fromRule: true }, all);
      await desktop.restore(NOTHING);
      expect(system.wallpaper).toEqual(changed);
      expect(system.wallpapersSet).toHaveLength(1);
    }
  });

  it('continues to update and restore only the managed displays in any order', async () => {
    const { desktop, system, file, open } = ready((make) => new FakeScreens({ A: make('a.jpg'), B: make('b.jpg') }));
    const b = system.shows.get('B');
    await desktop.show(of(light), all);
    const painted = system.shows.get('B');
    const chosen = file('chosen.jpg');
    system.shows.set('A', chosen);
    system.connected = ['B', 'A'];
    await desktop.follow({ ...of(dark), fromRule: true }, all);
    expect(system.shows.get('A')).toBe(chosen);
    expect(system.shows.get('B')).not.toBe(painted);
    await open().desktop.restore(NOTHING);
    expect(Object.fromEntries(system.shows)).toEqual({ A: chosen, B: b });
  });

  it('checks a returning display even without restarting the app', async () => {
    const { desktop, system } = ready((make) => new FakeScreens({ A: make('a.jpg'), B: make('b.jpg') }));
    await desktop.show(of(light), all);
    system.connected = ['A'];
    await desktop.restore(NOTHING);
    system.shows.set('B', '/new.jpg');
    system.connected = ['A', 'B'];
    await desktop.resume();
    expect(system.shows.get('B')).toBe('/new.jpg');
  });
});

describe('what is recorded just before a change', () => {
  it('is the wallpaper of that moment when only light and dark mode had been changed before', async () => {
    const { desktop, system, file } = ready((make) => new FakeSystem(picture(make('old.jpg'))));
    await desktop.show(of(dark), onlyMode);
    const chosenLater = picture(file('chosen-later.jpg'));
    system.wallpaper = chosenLater;
    await desktop.show(of(light), all);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(system.wallpaper.pictures).toEqual(chosenLater.pictures);
  });

  it('is the mode of that moment when only the wallpaper had been changed before', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('old.jpg'))));
    await desktop.show(of(dark), onlyWallpaper);
    system.appearance = { mode: 'dark', options: { chosen: 'later' } };
    await desktop.show(of(light), all);
    await desktop.restore(NOTHING);
    expect(system.appearance).toEqual({ mode: 'dark', options: { chosen: 'later' } });
  });

  it('stays the first one while a part is changed again and again', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('old.jpg'))));
    const { pictures } = system.wallpaper;
    for (const look of [dark, light, dark]) await desktop.show(of(look), all);
    await desktop.restore(NOTHING);
    expect(system.wallpaper.pictures).toEqual(pictures);
    expect(system.appearance.mode).toBe('light');
  });
});

describe('several displays', () => {
  const two = () => ready((make) => new FakeScreens({ A: make('a.jpg'), B: make('b.jpg') }));

  it('records a display that is connected after the first look, before it is painted', async () => {
    const { desktop, system, file, drawings } = ready((make) => new FakeScreens({ A: make('a.jpg') }));
    const a = system.shows.get('A');
    await desktop.show(of(first), all);
    const c = file('c.jpg');
    system.shows.set('C', c);
    // The new display is listed first, as macOS does with the main one.
    system.connected = ['C', 'A'];
    await desktop.show(of(first), all);
    expect(system.shows.get('C')).toContain(drawings.folder);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual({ A: a, C: c });
  });

  it('puts each picture back on its own display when their order has changed', async () => {
    const { desktop, system } = two();
    const before = Object.fromEntries(system.shows);
    await desktop.show(of(first), all);
    system.connected.reverse();
    await desktop.restore(NOTHING);
    expect(Object.fromEntries(system.shows)).toEqual(before);
  });

  it('keeps the original of a display that is away, also after a restart, and puts it back when it returns', async () => {
    const { desktop, original, system, open, folder } = two();
    const before = Object.fromEntries(system.shows);
    await desktop.show(of(first), all);
    system.connected = ['A'];
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: expect.stringMatching(/not connected/) });
    expect(system.shows.get('A')).toBe(before['A']);
    expect(system.shows.get('B')).not.toBe(before['B']);
    expect(original.summary).toBeNull();

    const later = open();
    expect(later.original.summary).toBeNull();
    expect(await later.desktop.resume()).toBeNull();
    // Meanwhile the user chose something else on the display that was done.
    system.shows.set('A', '/chosen.jpg');
    system.connected = ['B', 'A'];
    expect(await later.desktop.resume()).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual({ A: '/chosen.jpg', B: before['B'] });
    expect(existsSync(path.join(folder, 'original.json'))).toBe(false);
    expect(await later.desktop.resume()).toBeNull();
  });

  it('uses the kept copy when the picture of the returning display is gone', async () => {
    const { desktop, system } = two();
    await desktop.show(of(first), all);
    system.connected = ['A'];
    await desktop.restore(NOTHING);
    writeFileSync(path.join(path.dirname(system.shows.get('A') ?? ''), 'b.jpg'), 'replaced');
    system.connected = ['A', 'B'];
    await desktop.resume();
    expect(readFileSync(system.shows.get('B') ?? '', 'utf8')).toBe('b.jpg');
  });

  it('records a display that is connected while the system asks for permission to change the mode', async () => {
    const { desktop, system, file, drawings } = two();
    const before = { ...Object.fromEntries(system.shows), C: file('c.jpg') };
    const setAppearance = system.setAppearance.bind(system);
    system.setAppearance = async (appearance) => {
      if (!system.shows.has('C')) system.shows.set('C', before.C);
      system.connected = ['A', 'B', 'C'];
      await setAppearance(appearance);
    };
    expect(await desktop.show(of(dark), all)).toEqual({ ok: true, value: null });
    expect(system.shows.get('C')).toContain(drawings.folder);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual(before);
  });

  it('keeps every original when no display at all is connected', async () => {
    const { desktop, system } = two();
    const before = Object.fromEntries(system.shows);
    await desktop.show(of(first), all);
    system.connected = [];
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: expect.stringMatching(/not connected/) });
    system.connected = ['A', 'B'];
    expect(await desktop.resume()).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual(before);
  });

  it('leaves a picture alone that the user chose for a returned display while the app was closed', async () => {
    const { desktop, system, open, folder } = two();
    await desktop.show(of(first), all);
    system.connected = ['A'];
    await desktop.restore(NOTHING);
    system.connected = ['A', 'B'];
    system.shows.set('B', '/chosen.jpg');
    const later = open();
    expect(await later.desktop.resume()).toEqual({ ok: true, value: null });
    expect(system.shows.get('B')).toBe('/chosen.jpg');
    expect(existsSync(path.join(folder, 'original.json'))).toBe(false);
  });

  it('puts the original back on a returned display that still shows the picture used instead of a look', async () => {
    const { desktop, system, open, file } = two();
    const before = Object.fromEntries(system.shows);
    await desktop.show({ look: null, picture: file('own.jpg') }, all);
    await desktop.show(of(first), all);
    await desktop.show({ look: null, picture: file('own.jpg') }, all);
    system.connected = ['A'];
    await desktop.restore(NOTHING);
    system.connected = ['A', 'B'];
    expect(await open().desktop.resume()).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual(before);
  });

  it('still knows the original of a display that was away when a new look came', async () => {
    const { desktop, original, system } = two();
    const before = Object.fromEntries(system.shows);
    await desktop.show(of(first), all);
    system.connected = ['A'];
    await desktop.restore(NOTHING);
    await desktop.show(of(second), all);
    expect(original.summary).not.toBeNull();
    system.connected = ['A', 'B'];
    expect(await desktop.resume()).toBeNull();
    await desktop.show(of(second), all);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(Object.fromEntries(system.shows)).toEqual(before);
  });

  it('adds a new display to a record from an older version', async () => {
    const { system, folder, open, drawings, file } = two();
    const a = system.shows.get('A') ?? '';
    const saved = {
      recordedAt: '2026-05-01T10:00:00.000Z',
      wallpaper: { pictures: [{ kind: 'file', file: a, copy: null, sha256: null }], options: {}, exact: true },
      appearance: { mode: 'light', options: {} },
      changed: { wallpaper: true, appearance: false },
    };
    writeFileSync(path.join(folder, 'original.json'), JSON.stringify(saved));
    system.shows.set('A', path.join(drawings.folder, 'look-1.png'));
    const c = file('c.jpg');
    system.shows.set('C', c);
    system.connected = ['C', 'A'];
    const { desktop, original } = open();
    expect(original.summary).toEqual({ recordedAt: saved.recordedAt, canRestoreWallpaper: true });
    await desktop.show(of(first), all);
    await desktop.restore(NOTHING);
    expect(system.shows.get('A')).toBe(a);
    expect(system.shows.get('C')).toBe(c);
  });
});

describe('a system that refuses', () => {
  const refusal = async () => Promise.reject(new Error('Not allowed'));

  it('does not count light and dark mode as changed, so everything can still be put back', async () => {
    const { desktop, original, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    await desktop.show(of(dark), onlyWallpaper);
    system.setAppearance = refusal;
    expect(await desktop.show(of(dark), all)).toEqual({ ok: false, error: 'Not allowed' });
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(original.summary).toBeNull();
  });

  it('leaves a mode alone that the user chose after the refusal', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    const allowed = system.setAppearance.bind(system);
    system.setAppearance = refusal;
    await desktop.show(of(dark), all);
    system.setAppearance = allowed;
    system.appearance = { ...system.appearance, mode: 'dark' };
    await desktop.show(of(dark), onlyWallpaper);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(system.appearance.mode).toBe('dark');
  });

  it('leaves the wallpaper alone when light and dark mode cannot be changed', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    system.setAppearance = refusal;
    expect(await desktop.show(of(dark), all)).toEqual({ ok: false, error: 'Not allowed' });
    expect(system.wallpapersSet).toEqual([]);
  });

  it('goes back to the mode of before when the wallpaper cannot be changed', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    system.setWallpaper = refusal;
    expect(await desktop.show(of(dark), all)).toEqual({ ok: false, error: 'Not allowed' });
    expect(system.appearance.mode).toBe('light');
  });

  it('goes back to the mode of before when the wallpaper cannot be read any more', async () => {
    const { desktop, original, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    const allowed = system.setAppearance.bind(system);
    system.setAppearance = async (appearance) => {
      await allowed(appearance);
      system.refuses = appearance.mode === 'dark';
    };
    expect(await desktop.show(of(dark), all)).toEqual({ ok: false, error: 'No answer' });
    expect(system.appearance.mode).toBe('light');
    expect(system.wallpapersSet).toEqual([]);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(original.summary).toBeNull();
  });

  it('still tells that switching by itself may have stopped, after going back to the mode of before', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('mine.jpg')), { mode: 'light', options: { auto: '1' } }));
    // As on macOS, where choosing a mode ends the switching.
    system.setAppearance = async ({ mode }) => void (system.appearance = { mode, options: {} });
    system.setWallpaper = refusal;
    expect(await desktop.show(of(dark), all)).toEqual({ ok: false, error: 'Not allowed' });
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: expect.stringMatching(/choose Auto again/) });
  });

  it('does not count the wallpaper as changed when it is still the same after a refusal', async () => {
    const { desktop, original, system, file } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    const allowed = system.setWallpaper.bind(system);
    system.setWallpaper = refusal;
    await desktop.show(of(dark), all);
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(original.summary).toBeNull();

    await desktop.show(of(dark), all);
    const chosenLater = picture(file('chosen-later.jpg'));
    system.wallpaper = chosenLater;
    system.setWallpaper = allowed;
    await desktop.show(of(dark), all);
    await desktop.restore(NOTHING);
    expect(system.wallpaper.pictures).toEqual(chosenLater.pictures);
  });

  it('is asked again after a restart for a look it never got to show', async () => {
    const { desktop, open, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    const allowed = system.setAppearance.bind(system);
    system.setAppearance = refusal;
    await desktop.follow(of(dark), all);
    await desktop.show(of(light), all);
    desktop.giveUp(of(dark));
    expect(await desktop.follow(of(dark), all)).toBeNull();
    system.setAppearance = allowed;
    expect(await open().desktop.follow(of(dark), all)).toEqual({ ok: true, value: null });
  });

  it('does not put the wallpaper back twice when only the mode has to be tried again', async () => {
    const { desktop, original, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    await desktop.show(of(dark), all);
    const allowed = system.setAppearance.bind(system);
    system.setAppearance = refusal;
    expect(await desktop.restore(NOTHING)).toEqual({ ok: false, error: 'Not allowed' });
    system.wallpaper = picture('/chosen.jpg');
    system.setAppearance = allowed;
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(system.wallpaper).toEqual(picture('/chosen.jpg'));
    expect(system.appearance.mode).toBe('light');
    expect(original.summary).toBeNull();
  });

  it('needs no permission for a mode that is right already', async () => {
    const { desktop, original, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    await desktop.show(of(dark), all);
    system.setAppearance = refusal;
    system.appearance = { mode: 'light', options: {} };
    expect(await desktop.restore(NOTHING)).toEqual({ ok: true, value: null });
    expect(original.summary).toBeNull();
  });
});

describe('a target that is accepted as it is', () => {
  it('is still accepted after a restart, so the desktop stays as it is', async () => {
    const { desktop, open, system } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    await desktop.show(of(first), all);
    desktop.accept(NOTHING);
    const set = system.wallpapersSet.length;
    expect(await open().desktop.follow(NOTHING, all)).toBeNull();
    desktop.accept(of(second));
    expect(await open().desktop.follow(of(second), all)).toBeNull();
    expect(system.wallpapersSet).toHaveLength(set);
  });

  it('is what counts when it is accepted while the look is still being put on', async () => {
    const { desktop, open } = ready((make) => new FakeSystem(picture(make('mine.jpg'))));
    const shown = desktop.show(of(first), all);
    desktop.accept(NOTHING);
    expect(await shown).toEqual({ ok: true, value: null });
    expect(await open().desktop.follow(NOTHING, all)).toBeNull();
  });
});

describe('the look of a rule', () => {
  const none = { wallpaper: false, systemAppearance: false };
  const rule = { ...of(dark), fromRule: true };

  it('goes away also when the rule ends, and looks may change nothing any more, while it is still being put on', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('before.jpg'))));
    const setWallpaper = system.setWallpaper.bind(system);
    let own: Promise<unknown> = Promise.resolve();
    system.setWallpaper = async (wallpaper) => {
      system.setWallpaper = setWallpaper;
      own = desktop.show({ look: light, picture: null }, none);
      await setWallpaper(wallpaper);
    };
    await desktop.show(rule, all);
    const ofRule = system.wallpaper;
    await own;
    expect(system.wallpaper).not.toEqual(ofRule);
    expect(system.appearance.mode).toBe('light');
  });

  it('changes nothing that the rule was not allowed to change', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('before.jpg'))));
    await desktop.show(rule, { wallpaper: false, systemAppearance: true });
    await desktop.show(of(light), none);
    expect(system.wallpapersSet).toEqual([]);
    expect(system.appearance.mode).toBe('light');
  });

  it('is only put away once', async () => {
    const { desktop, system } = ready((make) => new FakeSystem(picture(make('before.jpg'))));
    await desktop.show(rule, all);
    await desktop.show(of(light), none);
    const set = system.wallpapersSet.length;
    await desktop.show(of(first), none);
    expect(system.wallpapersSet).toHaveLength(set);
  });
});
