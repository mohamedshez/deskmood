import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { picture } from '../os/types';
import { tempFolder } from '../testing/folder';
import { FakeSystem } from '../testing/system';
import { OriginalStore } from './original';

function setUp() {
  const folder = tempFolder();
  const file = path.join(folder, 'mine.jpg');
  const drawings = path.join(folder, 'drawings');
  writeFileSync(file, 'my picture');
  const open = () => new OriginalStore(folder, drawings);
  return { folder, file, drawings, open, system: new FakeSystem(picture(file), { mode: 'dark', options: { kept: '1' } }) };
}

describe('OriginalStore', () => {
  it('records the desktop once, even after a restart', async () => {
    const { open, system, file } = setUp();
    const store = open();
    expect(store.summary).toBeNull();
    await store.record(system, new Date('2026-05-01T10:00:00Z'));
    store.markChanged('wallpaper');
    system.wallpaper = picture('/other.png');
    await store.record(system);
    const later = open();
    await later.record(system);
    expect(system.reads).toBe(1);
    expect(later.summary).toEqual({ recordedAt: '2026-05-01T10:00:00.000Z', canRestoreWallpaper: true });
    expect(await later.restore(system)).toBeNull();
    expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file }]);
    expect(open().summary).toBeNull();
  });

  it('keeps Mac fit and fill after restart even when restoring the backup copy', async () => {
    const { open, system, file } = setUp();
    const macFit = { scaling: 0, clipping: false, fill: [0, 0.5, 1, 1] as [number, number, number, number] };
    system.wallpaper = { ...picture(file), pictures: [{ kind: 'file', file, macFit }], screens: ['screen'] };
    const store = open();
    await store.record(system);
    await store.applyWallpaper(system, '/drawn.png', false);
    rmSync(file);
    expect(await open().restore(system)).toBeNull();
    expect(system.wallpaper.pictures[0]).toMatchObject({ kind: 'file', macFit });
    expect(system.wallpaper.screens).toEqual(['screen']);
  });

  it('restores a returning monitor’s own settings even with the same original file', async () => {
    const { open, system, file } = setUp();
    const left = { kind: 'file', file, macFit: { scaling: 2, clipping: false } } as const;
    const right = { kind: 'file', file, macFit: { scaling: 3, clipping: true } } as const;
    system.wallpaper = { ...picture(file), pictures: [left, right], screens: ['left', 'right'] };
    const store = open();
    await store.record(system);
    await store.applyWallpaper(system, '/drawn.png', false);
    system.wallpaper = { ...picture('/drawn.png'), screens: ['right'] };
    expect(await store.restore(system)).toMatch(/connect/);
    expect(system.wallpaper.pictures).toEqual([right]);
    system.wallpaper = { ...picture('/drawn.png'), screens: ['left'] };
    expect(await open().resume(system)).toEqual({ note: null });
    expect(system.wallpaper.pictures).toEqual([left]);
    expect(open().summary).toBeNull();
  });

  it('puts back only what was changed', async () => {
    const { open, system } = setUp();
    const store = open();
    await store.record(system);
    store.markChanged('appearance');
    await store.restore(system);
    expect(system.wallpapersSet).toEqual([]);
    expect(system.appearancesSet).toEqual([{ mode: 'dark', options: { kept: '1' } }]);
  });

  it.each([
    ['deleted', (file: string) => rmSync(file)],
    ['replaced', (file: string) => writeFileSync(file, 'another picture')],
  ])('uses its own copy when the picture was %s, and keeps that copy', async (_, spoil) => {
    const { open, system, file } = setUp();
    const store = open();
    await store.record(system);
    store.markChanged('wallpaper');
    spoil(file);
    expect(await store.restore(system)).toBeNull();
    const [used] = system.wallpaper.pictures;
    if (used?.kind !== 'file') throw new Error('No picture');
    expect(used.file).not.toBe(file);
    expect(readFileSync(used.file, 'utf8')).toBe('my picture');
  });

  it('removes its copy when the picture itself could be used', async () => {
    const { folder, open, system } = setUp();
    const store = open();
    await store.record(system);
    store.markChanged('wallpaper');
    await store.restore(system);
    const left = readdirSync(path.join(folder, 'original'), { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    expect(left).toEqual([]);
  });

  it('is honest about a wallpaper that cannot be put back', async () => {
    const { open, system } = setUp();
    system.wallpaper = { ...system.wallpaper, exact: false };
    const store = open();
    await store.record(system);
    store.markChanged('wallpaper');
    expect(store.summary?.canRestoreWallpaper).toBe(false);
    expect(await store.restore(system)).toMatch(/Choose it again/);
  });

  it('never takes one of our own drawings for the original', async () => {
    const { open, system, drawings } = setUp();
    system.wallpaper = picture(path.join(drawings, 'look-1.png'));
    const store = open();
    await store.record(system);
    expect(store.summary?.canRestoreWallpaper).toBe(false);
  });

  it('records nothing when the desktop cannot be read', async () => {
    const { folder, open, system } = setUp();
    system.refuses = true;
    const store = open();
    await expect(store.record(system)).rejects.toThrow('No answer');
    expect(store.summary).toBeNull();
    expect(existsSync(path.join(folder, 'original.json'))).toBe(false);
  });

  it('keeps the record when the system refuses to put it back', async () => {
    const { open, system } = setUp();
    const store = open();
    await store.record(system);
    store.markChanged('wallpaper');
    system.setWallpaper = async () => Promise.reject(new Error('Refused'));
    await expect(store.restore(system)).rejects.toThrow('Refused');
    expect(open().summary).not.toBeNull();
  });
});

describe('a record that cannot be used', () => {
  const recordOf = (folder: string) => path.join(folder, 'original.json');

  it('is not written over while it cannot be opened, and is used once it can be', async () => {
    const { folder, drawings, system, open, file } = setUp();
    const store = open();
    await store.record(system);
    store.markChanged('wallpaper');
    const text = readFileSync(recordOf(folder), 'utf8');
    // A folder under that name cannot be read as a file on any system.
    rmSync(recordOf(folder));
    mkdirSync(recordOf(folder));
    const onProblem = vi.fn();
    const later = new OriginalStore(folder, drawings, onProblem);
    expect(onProblem).toHaveBeenCalledWith(expect.stringMatching(/could not be opened/));
    system.wallpaper = picture('/other.png');
    await expect(later.record(system)).rejects.toThrow(/could not be opened/);
    await expect(later.restore(system)).rejects.toThrow(/could not be opened/);

    rmSync(recordOf(folder), { recursive: true });
    writeFileSync(recordOf(folder), text);
    expect(await later.restore(system)).toBeNull();
    expect(onProblem).toHaveBeenLastCalledWith(null);
    expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file }]);
  });

  it('is kept aside when it is damaged, and the user is told where the pictures are', async () => {
    const { folder, drawings, system } = setUp();
    writeFileSync(recordOf(folder), '{"recordedAt": "20');
    const onProblem = vi.fn();
    const store = new OriginalStore(folder, drawings, onProblem);
    const kept = readdirSync(folder).find((name) => name.startsWith('original.damaged-')) ?? '';
    expect(readFileSync(path.join(folder, kept), 'utf8')).toBe('{"recordedAt": "20');
    expect(onProblem).toHaveBeenCalledWith(expect.stringContaining(kept));
    expect(onProblem).toHaveBeenCalledWith(expect.stringContaining(path.join(folder, 'original')));
    await store.record(system);
    expect(store.summary).not.toBeNull();
  });
});
