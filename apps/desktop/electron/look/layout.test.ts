import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BUILT_IN_LOOKS } from '@deskmood/core';
import { expect, it } from 'vitest';
import { tempFolder } from '../testing/folder';
import { FakeSystem, pngOf } from '../testing/system';
import { picture } from '../os/types';
import { Desktop } from './desktop';
import { Drawings, pngSize } from './drawings';
import { FakeScreens } from './fake-screens';
import { bounded, layout, physicalSize } from './layout';
import { OriginalStore } from './original';
import type { Size } from './renderer';

const look = { look: BUILT_IN_LOOKS[0]!, picture: null };
const enabled = { wallpaper: true, systemAppearance: false };
const display = (id: number, x: number, width: number, height: number, scaleFactor = 1) =>
  ({ id, bounds: { x, y: 0, width, height }, size: { width, height }, scaleFactor });
const retina = display(1, 0, 1512, 982, 2);
const portrait = display(2, -1080, 1080, 1920);
const large = physicalSize(retina);
const small = physicalSize(portrait);

function setup() {
  const folder = tempFolder();
  const original = path.join(folder, 'original.png');
  writeFileSync(original, 'original');
  const system = new FakeScreens({ A: original, B: original, C: original });
  const sizes = new Map([['A', large], ['B', small], ['C', small]]);
  const read = system.getWallpaper.bind(system);
  system.getWallpaper = async () => ({ ...await read(), sizes });
  const drawings = new Drawings(path.join(folder, 'drawings'));
  const requests: Size[] = [];
  let displays = [retina, portrait, display(3, 1512, 1080, 1920)];
  const open = (render = async (size: Size) => pngOf(size.width, size.height)) => new Desktop({
    system, folder, drawings, original: new OriginalStore(folder, drawings.folder), size: () => large,
    layout: () => layout(displays, false),
    render: async (_, size) => { requests.push(size); return render(size); },
  });
  const drawn = (id: string) => pngSize(readFileSync(system.shows.get(id)!));
  return { system, sizes, drawings, requests, open, drawn, original,
    resize: () => { displays = [retina, display(2, -1920, 1920, 1080), displays[2]!]; sizes.set('B', { width: 1920, height: 1080 }); } };
}

it('renders once per physical size and maps the results after a reorder', async () => {
  const { system, requests, open, drawn } = setup();
  const desktop = open(async ({ width, height }) => {
    system.connected = ['C', 'A', 'B'];
    return pngOf(width, height);
  });
  expect((await desktop.show(look, enabled)).ok).toBe(true);
  expect(requests).toEqual([{ width: 3024, height: 1964 }, { width: 1080, height: 1920 }]);
  expect(drawn('A')).toEqual(large);
  expect(drawn('B')).toEqual(small);
  expect(system.shows.get('B')).toBe(system.shows.get('C'));
  expect(await open().follow(look, enabled)).toBeNull();
});

it('redraws after a secondary rotation, respects manual changes and restores each managed screen', async () => {
  const { system, open, resize, drawn, original } = setup();
  await open().show(look, enabled);
  system.shows.set('C', '/chosen.png');
  resize();
  expect((await open().follow(look, enabled))?.ok).toBe(true);
  expect(drawn('B')).toEqual({ width: 1920, height: 1080 });
  expect(system.shows.get('C')).toBe('/chosen.png');
  expect((await open().restore({ look: null, picture: null })).ok).toBe(true);
  expect(Object.fromEntries(system.shows)).toEqual({ A: original, B: original, C: '/chosen.png' });
});

it('never changes a display if a later rendering fails', async () => {
  const { system, open, drawings } = setup();
  const result = await open(async ({ width, height }) => {
    if (width === small.width) throw new Error('render failed');
    return pngOf(width, height);
  }).show(look, enabled);
  expect(result).toEqual({ ok: false, error: 'render failed' });
  expect(system.wallpapersSet).toHaveLength(0);
  expect(readdirSync(path.dirname(drawings.folder))).not.toContain('drawings');
});

it('keeps a custom image unchanged on all displays', async () => {
  const { open, system, requests } = setup();
  await open().show({ look: null, picture: '/photo.jpg' }, enabled);
  expect(requests).toEqual([]);
  expect([...system.shows.values()]).toEqual(Array(3).fill('/photo.jpg'));
});

it('builds a clipped GNOME span using negative origins and restores the original fit', async () => {
  const folder = tempFolder();
  const photo = path.join(folder, 'photo.jpg');
  writeFileSync(photo, 'original');
  const system = new FakeSystem({ ...picture(photo), options: { fit: 'centered' } });
  const drawings = new Drawings(path.join(folder, 'drawings'));
  const requests: Size[] = [];
  const desktop = new Desktop({
    folder, system, drawings, original: new OriginalStore(folder, drawings.folder), size: () => large,
    layout: () => layout([portrait, display(1, 0, 2560, 1440)], true),
    render: async (_, size) => { requests.push(size); return pngOf(size.width, size.height); },
  });
  expect((await desktop.show(look, enabled)).ok).toBe(true);
  expect(requests).toEqual([{ width: 3640, height: 1920, tiles: [
    { x: 1080, y: 0, width: 2560, height: 1440 }, { x: 0, y: 0, width: 1080, height: 1920 },
  ] }]);
  expect(system.wallpaper.options).toEqual({ fit: 'spanned' });
  await desktop.restore({ look: null, picture: null });
  expect(system.wallpaper.options).toEqual({ fit: 'centered' });
});

it('bounds large images, avoids mirrored or oversized spans and ignores enumeration order', () => {
  expect(bounded({ width: 16384, height: 8192 })).toEqual({ width: 8192, height: 4096 });
  expect(layout([portrait, retina], false)).toEqual(layout([retina, portrait], false));
  expect(layout([retina, display(2, 0, 1920, 1080)], true).span).toBeUndefined();
  expect(layout([retina, display(2, 100000, 1920, 1080)], true).span).toBeUndefined();
});
