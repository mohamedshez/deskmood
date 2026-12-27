import { randomUUID } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { WIDGET_IDS, backupSchema, type Backup, type BackupPreview, type Platform, type Result, type Settings } from '@deskmood/core';
import { fileTime, writeAtomic } from './files';
import { fail, ok } from './result';
import { isUsablePicture } from './settings/picture';

const MAX_BYTES = 2 * 1024 * 1024;

export function writeBackup(file: string, settings: Settings, appVersion: string, now = new Date()): void {
  const backup: Backup = { kind: 'deskmood-backup', createdAt: now.toISOString(), appVersion, settings };
  writeAtomic(file, `${JSON.stringify(backup, null, 2)}\n`);
}

/** Holds the one backup the user is looking at between "read" and "restore". */
export class Backups {
  private checked: { token: string; settings: Settings } | null = null;

  constructor(
    private readonly folder: string,
    private readonly appVersion: string,
    private readonly platform: Platform,
  ) {}

  read(file: string): Result<BackupPreview> {
    this.checked = null;
    let content: unknown;
    try {
      if (statSync(file).size > MAX_BYTES) return fail('That file is too large to be a backup.');
      content = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      return fail('That file could not be read as a backup.');
    }
    const backup = backupSchema.safeParse(content);
    if (!backup.success) return fail('That file is not a backup, or it is damaged. Nothing was changed.');
    const { settings, createdAt, appVersion } = backup.data;
    const token = randomUUID();
    this.checked = { token, settings };
    return ok({
      token,
      createdAt,
      appVersion,
      customLooks: settings.customLooks.length,
      rules: settings.rules.length,
      widgetsOn: WIDGET_IDS.filter((id) => settings.widgets[id].enabled).length,
    });
  }

  /** The settings to use now. The current ones are saved in the data folder first. */
  take(token: string, current: Settings, now = new Date()): Result<Settings> {
    if (this.checked?.token !== token) return fail('Choose the backup file again.');
    const { settings } = this.checked;
    writeBackup(path.join(this.folder, `before-restore-${fileTime(now)}.json`), current, this.appVersion, now);
    this.checked = null;
    const picture = settings.picture !== null && isUsablePicture(settings.picture, this.platform) ? settings.picture : null;
    return ok({ ...settings, picture });
  }
}
