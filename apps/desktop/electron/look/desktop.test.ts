import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BUILT_IN_LOOKS, type Look } from '@livery/core';
import { describe, expect, it } from 'vitest';
import { picture } from '../os/types';
import { tempFolder } from '../testing/folder';
import { FakeSystem, pngOf } from '../testing/system';
import { Desktop, SUPERSEDED } from './desktop';
import { Drawings } from './drawings';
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
    expect(await newer).toEqual({ ok: true, value: undefined });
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
