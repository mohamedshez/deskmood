import { rmSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { OriginalStore } from '../look/original';
import { tempFolder } from '../testing/folder';
import { windows } from './windows';

const left = String.raw`\\?\DISPLAY#LEFT#123`;
const right = String.raw`\\?\DISPLAY#RIGHT#456`;

function desktop() {
  const folder = tempFolder();
  function photo(name: string) {
    const file = path.join(folder, name);
    writeFileSync(file, name);
    return file;
  }
  const original = new Map([[left, photo('a.jpg')], [right, photo("B ${x} ' 猫.jpg")]]);
  const shown = new Map(original);
  const screens = [left, right];
  const positions: string[] = [];
  const writes: { screen: string; file: string }[][] = [];
  const system = windows(async (_, args, options) => {
    if (!options?.changes) return JSON.stringify({
      file: 'shared.jpg', style: '6', tile: '0', kind: 0, apps: 1, system: 1, position: 3,
      monitors: screens.map((screen) => ({ screen, file: shown.get(screen) })),
    });
    expect(args.join(' ')).not.toContain(left);
    expect(args.join(' ')).not.toContain('猫');
    const updates = JSON.parse(options.env?.['DESKMOOD_MONITORS'] ?? '[]');
    positions.push(options.env?.['DESKMOOD_POSITION'] ?? '');
    writes.push(updates);
    for (const { screen, file } of updates) shown.set(screen, file);
    return '';
  });
  const open = () => new OriginalStore(folder, path.join(folder, 'drawings'));
  const look = photo('look.png');
  const apply = async (store: OriginalStore, automatic = false) => {
    await store.prepare(system, false);
    await store.applyWallpaper(system, look, automatic);
  };
  return { folder, system, original, shown, screens, positions, writes, open, apply, photo };
}

describe('Windows monitor wallpapers', () => {
  it('reads physical monitor dimensions by device path', async () => {
    const wide = { width: 3840, height: 2160 };
    const rotated = { width: 1440, height: 2560 };
    const system = windows(async () => JSON.stringify({
      monitors: [{ screen: right, file: null, size: rotated }, { screen: left, file: 'left.png', size: wide }],
      position: 4, kind: 0,
    }));
    expect((await system.getWallpaper()).sizes).toEqual(new Map([[left, wide], [right, rotated]]));
  });

  it('restores by device path across restart and display reordering', async () => {
    const { system, original, shown, screens, open, apply, positions } = desktop();
    expect((await system.getWallpaper()).screens).toEqual([left, right]);
    await apply(open());
    expect(shown.get(left)).toBe(shown.get(right));
    screens.reverse();
    expect(await open().restore(system)).toBeNull();
    expect(shown).toEqual(original);
    expect(positions).toEqual(['4', '3']);
  });

  it('defers a disconnected display and uses the saved copy if its source was deleted', async () => {
    const { system, original, shown, screens, open, apply, writes } = desktop();
    const store = open();
    await apply(store);
    screens.pop();
    expect(await store.restore(system)).toMatch(/not connected/);
    expect(writes.at(-1)).toEqual([{ screen: left, file: original.get(left) }]);
    rmSync(original.get(right)!);
    screens.unshift(right);
    expect(await open().resume(system)).toEqual({ note: null });
    expect(writes.at(-1)?.map((item) => item.screen)).toEqual([right]);
    expect(readFileSync(shown.get(right)!, 'utf8')).toBe("B ${x} ' 猫.jpg");
  });

  it('leaves a manual choice on one screen through an automatic change and restore', async () => {
    const { system, original, shown, open, apply, writes, photo } = desktop();
    const store = open();
    await apply(store);
    const manual = photo('holiday.png');
    shown.set(left, manual);
    await apply(store, true);
    expect(writes.at(-1)?.map((item) => item.screen)).toEqual([right]);
    await store.restore(system);
    expect(shown.get(left)).toBe(manual);
    expect(shown.get(right)).toBe(original.get(right));
  });

  it('does not broadcast a shared restore point from an earlier Windows version', async () => {
    const { folder, system, open, shown, photo, writes } = desktop();
    const previous = photo('previous.jpg');
    const look = path.join(folder, 'drawings', 'previous-look.png');
    const manual = photo('manual.jpg');
    shown.set(left, look);
    shown.set(right, manual);
    writeFileSync(path.join(folder, 'original.json'), JSON.stringify({
      recordedAt: '2026-12-01T10:00:00Z',
      wallpaper: { pictures: [{ kind: 'file', file: previous, copy: null, sha256: null }], options: { style: '6', tile: '0' }, exact: true },
      appearance: { mode: 'light', options: {} },
      changed: { wallpaper: true, appearance: false }, painted: [],
    }));
    await open().restore(system);
    expect(writes).toEqual([[{ screen: left, file: previous }]]);
    expect(shown.get(right)).toBe(manual);
  });

  it('records a monitor added later before painting it', async () => {
    const { system, original, shown, screens, open, apply } = desktop();
    screens.pop();
    const store = open();
    await apply(store);
    screens.unshift(right);
    await apply(store, true);
    expect(shown.get(right)).toBe(shown.get(left));
    await open().restore(system);
    expect(shown).toEqual(original);
  });

  it('skips missing pictures without shifting the next picture to the wrong display', async () => {
    const { system, writes } = desktop();
    await system.setWallpaper({
      screens: [left, right], pictures: [{ kind: 'unknown' }, { kind: 'file', file: 'right.jpg' }], options: {}, exact: false,
    });
    expect(writes).toEqual([[{ screen: right, file: 'right.jpg' }]]);
  });

  it('distinguishes plain backgrounds from slideshows and Spotlight', async () => {
    for (const kind of [1, 2, 3]) {
      const system = windows(async () => JSON.stringify({
        monitors: [{ screen: left, file: kind === 1 ? '' : 'slide.jpg' }], position: 4, kind,
      }));
      const saved = await system.getWallpaper();
      expect(saved.exact).toBe(kind === 1);
      expect(saved.pictures[0]?.kind).toBe(kind === 1 ? 'colour' : 'file');
    }
  });

  it('retains the saved wallpaper if a monitor disconnects during restore', async () => {
    const { system, screens, original, shown, open, apply } = desktop();
    const store = open();
    await apply(store);
    const failed = { ...system, setWallpaper: async () => { throw new Error('A monitor was disconnected.'); } };
    await expect(store.restore(failed)).rejects.toThrow(/disconnected/);
    screens.reverse();
    await open().restore(system);
    expect(shown).toEqual(original);
  });

  it('rejects duplicate IDs instead of recording an ambiguous desktop', async () => {
    const { screens, system } = desktop();
    screens.push(left);
    await expect(system.getWallpaper()).rejects.toThrow();
  });

  it('does not silently apply one file to every monitor for a malformed request', async () => {
    const { writes, system } = desktop();
    await expect(system.setWallpaper({ screens: [left, right], pictures: [{ kind: 'file', file: 'one.jpg' }], options: {}, exact: true })).rejects.toThrow();
    expect(writes).toEqual([]);
  });
});
