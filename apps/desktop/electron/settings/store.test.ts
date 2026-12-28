import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { defaultSettings } from '@deskmood/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tempFolder } from '../testing/folder';
import { SettingsStore } from './store';

const now = () => new Date('2026-05-01T10:20:30.400Z');

describe('SettingsStore', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('starts with the defaults and writes nothing until something changes', () => {
    const folder = tempFolder();
    const store = new SettingsStore(folder, { onProblem: vi.fn() });
    store.flush();
    expect(store.value).toEqual(defaultSettings());
    expect(readdirSync(folder)).toEqual([]);
  });

  it('saves several quick changes once, and reads them back', () => {
    const folder = tempFolder();
    const store = new SettingsStore(folder, { onProblem: vi.fn() });
    store.set({ ...store.value, note: 'one' });
    store.set({ ...store.value, note: 'two' });
    expect(existsSync(store.file)).toBe(false);
    vi.advanceTimersByTime(400);
    expect(readdirSync(folder)).toEqual(['settings.json']);
    expect(new SettingsStore(folder, { onProblem: vi.fn() }).value.note).toBe('two');
  });

  it.each([
    ['half a file', '{"version": 1, "note": "ab'],
    ['values that are not allowed', JSON.stringify({ ...defaultSettings(), note: 5 })],
    ['an empty file', ''],
  ])('keeps a damaged file aside and starts with the defaults: %s', (_, text) => {
    const folder = tempFolder();
    writeFileSync(path.join(folder, 'settings.json'), text);
    const onProblem = vi.fn();
    const store = new SettingsStore(folder, { onProblem, now });
    const kept = 'settings.damaged-2026-05-01T10-20-30-400Z.json';
    expect(store.value).toEqual(defaultSettings());
    expect(readFileSync(path.join(folder, kept), 'utf8')).toBe(text);
    expect(onProblem).toHaveBeenCalledWith(expect.stringContaining(kept));
    store.set({ ...store.value, note: 'new' });
    store.flush();
    expect(readFileSync(path.join(folder, kept), 'utf8')).toBe(text);
    expect(onProblem).toHaveBeenLastCalledWith(expect.stringContaining(kept));
  });

  it('keeps a dismissed warning quiet after saving but still reports a write failure', () => {
    const folder = tempFolder();
    writeFileSync(path.join(folder, 'settings.json'), '{');
    const onProblem = vi.fn();
    const store = new SettingsStore(folder, { onProblem });
    store.dismissWarning();
    expect(onProblem).toHaveBeenLastCalledWith(null);
    store.set({ ...store.value, note: 'new' });
    store.flush();
    expect(onProblem).toHaveBeenLastCalledWith(null);
    mkdirSync(`${store.file}.tmp`);
    store.set({ ...store.value, note: 'changed' });
    store.flush();
    expect(onProblem).toHaveBeenLastCalledWith(expect.stringContaining('could not be saved'));
  });

  it('fills in settings that a newer version added', () => {
    const folder = tempFolder();
    writeFileSync(path.join(folder, 'settings.json'), JSON.stringify({ version: 1, note: 'kept' }));
    const onProblem = vi.fn();
    expect(new SettingsStore(folder, { onProblem }).value).toEqual({ ...defaultSettings(), note: 'kept' });
    expect(onProblem).not.toHaveBeenCalled();
  });

  it('reports a failed save, keeps the change and tries again', () => {
    const folder = tempFolder();
    const onProblem = vi.fn();
    const store = new SettingsStore(folder, { onProblem });
    // A folder in the way of the temporary file makes writing fail on every system.
    mkdirSync(`${store.file}.tmp`);
    store.set({ ...store.value, note: 'kept' });
    store.flush();
    expect(onProblem).toHaveBeenLastCalledWith(expect.stringContaining('could not be saved'));
    expect(store.value.note).toBe('kept');
  });

  it('keeps a file it cannot open aside, instead of writing over it', () => {
    const folder = tempFolder();
    // A folder under that name cannot be read as a file on any system.
    mkdirSync(path.join(folder, 'settings.json'));
    writeFileSync(path.join(folder, 'settings.json', 'inside'), 'kept');
    const onProblem = vi.fn();
    const store = new SettingsStore(folder, { onProblem, now });
    const kept = 'settings.unopened-2026-05-01T10-20-30-400Z.json';
    expect(onProblem).toHaveBeenCalledWith(expect.stringMatching(/could not be opened/));
    expect(onProblem).toHaveBeenCalledWith(expect.stringContaining(kept));
    store.set({ ...store.value, note: 'new' });
    store.flush();
    expect(readFileSync(path.join(folder, kept, 'inside'), 'utf8')).toBe('kept');
    expect(new SettingsStore(folder, { onProblem: vi.fn() }).value.note).toBe('new');
  });

  it('saves nothing while the old file cannot be kept aside, and saves again once it can', () => {
    const folder = tempFolder();
    const file = path.join(folder, 'settings.json');
    writeFileSync(file, 'damaged but dear');
    // A folder in the way of the new name makes both moving and copying fail on every system.
    const inTheWay = path.join(folder, 'settings.damaged-2026-05-01T10-20-30-400Z.json');
    mkdirSync(path.join(inTheWay, 'full'), { recursive: true });
    const onProblem = vi.fn();
    const store = new SettingsStore(folder, { onProblem, now });
    store.set({ ...store.value, note: 'new' });
    store.flush();
    expect(readFileSync(file, 'utf8')).toBe('damaged but dear');
    expect(onProblem).toHaveBeenLastCalledWith(expect.stringMatching(/not being saved/));

    rmSync(inTheWay, { recursive: true });
    store.flush();
    expect(readFileSync(inTheWay, 'utf8')).toBe('damaged but dear');
    expect(new SettingsStore(folder, { onProblem: vi.fn() }).value.note).toBe('new');
  });

  it('saves again once the file that was in the way is gone', () => {
    const folder = tempFolder();
    const file = path.join(folder, 'settings.json');
    writeFileSync(file, 'damaged');
    mkdirSync(path.join(folder, 'settings.damaged-2026-05-01T10-20-30-400Z.json', 'full'), { recursive: true });
    const store = new SettingsStore(folder, { onProblem: vi.fn(), now });
    rmSync(file);
    store.set({ ...store.value, note: 'new' });
    store.flush();
    expect(new SettingsStore(folder, { onProblem: vi.fn() }).value.note).toBe('new');
  });
});
