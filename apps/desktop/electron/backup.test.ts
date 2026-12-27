import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defaultSettings } from '@deskmood/core';
import { describe, expect, it } from 'vitest';
import { Backups, writeBackup } from './backup';
import { tempFolder } from './testing/folder';

const setUp = () => {
  const folder = tempFolder();
  const file = path.join(folder, 'backup.json');
  return { folder, file, backups: new Backups(folder, '1.0.0', 'macos') };
};

describe('Backups', () => {
  it('restores what was saved, after keeping the current settings', () => {
    const { folder, file, backups } = setUp();
    const saved = { ...defaultSettings(), note: 'saved' };
    saved.widgets.clock.enabled = true;
    writeBackup(file, saved, '0.9.0', new Date('2026-05-01T10:00:00Z'));
    const preview = backups.read(file);
    if (!preview.ok) throw new Error(preview.error);
    expect(preview.value).toMatchObject({ createdAt: '2026-05-01T10:00:00.000Z', appVersion: '0.9.0', customLooks: 0, rules: 0, widgetsOn: 1 });
    const current = { ...defaultSettings(), note: 'current' };
    expect(backups.take(preview.value.token, current)).toEqual({ ok: true, value: saved });
    const kept = readdirSync(folder).find((name) => name.startsWith('before-restore-')) ?? '';
    expect(JSON.parse(readFileSync(path.join(folder, kept), 'utf8'))).toMatchObject({ settings: { note: 'current' } });
    expect(backups.take(preview.value.token, current).ok).toBe(false);
  });

  it('leaves out a picture that is not on this computer', () => {
    const { file, backups } = setUp();
    writeBackup(file, { ...defaultSettings(), picture: '/nowhere/a.png' }, '1.0.0');
    const preview = backups.read(file);
    const taken = preview.ok ? backups.take(preview.value.token, defaultSettings()) : null;
    expect(taken?.ok && taken.value.picture).toBeNull();
  });

  it.each([
    ['no JSON', 'hello'],
    ['another file', '{"name": "x"}'],
    ['settings that are not allowed', JSON.stringify({ kind: 'deskmood-backup', createdAt: '2026-05-01T10:00:00Z', appVersion: '1', settings: { version: 1, note: 4 } })],
    ['a huge file', ' '.repeat(3 * 1024 * 1024)],
  ])('refuses %s', (_, text) => {
    const { file, backups } = setUp();
    writeFileSync(file, text);
    expect(backups.read(file).ok).toBe(false);
  });

  it('forgets an earlier backup when a later one cannot be read', () => {
    const { file, backups } = setUp();
    writeBackup(file, defaultSettings(), '1.0.0');
    const preview = backups.read(file);
    writeFileSync(file, 'damaged');
    backups.read(file);
    expect(preview.ok && backups.take(preview.value.token, defaultSettings()).ok).toBe(false);
  });
});
