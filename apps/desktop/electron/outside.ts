import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { BRAND, type AppState, type Settings } from '@deskmood/core';
import { app, dialog, screen, shell, type BrowserWindow } from 'electron';
import type { Backups } from './backup';
import { writeBackup } from './backup';
import type { Calls } from './calls';
import type { DryRun } from './os/run';
import { reportText } from './report';
import { done, fail, ok } from './result';
import type { Updates } from './updates';

type Parts = {
  window: BrowserWindow;
  dryRun: DryRun | null;
  backups: Backups;
  updates: Updates;
  settings: () => Settings;
  state: () => AppState;
  replaceSettings: (settings: Settings) => ReturnType<Calls['updateSettings']>;
};

const LINKS = {
  site: BRAND.site,
  repo: BRAND.repoUrl,
  releases: `${BRAND.repoUrl}/releases`,
  issues: `${BRAND.repoUrl}/issues`,
} as const;

const today = () => new Date().toISOString().slice(0, 10);

type OutsideCalls = Pick<
  Calls,
  'saveBackup' | 'readBackup' | 'restoreBackup' | 'getReport' | 'saveReport' | 'checkForUpdate' | 'downloadUpdate' | 'openDataFolder' | 'openLink'
>;

/** The calls that reach files the user picks, the browser or the network. */
export function outsideCalls({ window, dryRun, backups, updates, settings, state, replaceSettings }: Parts): OutsideCalls {
  const askWhereToSave = async (name: string, kind: string, extension: string) => {
    const { filePath } = await dialog.showSaveDialog(window, {
      defaultPath: path.join(app.getPath('documents'), name),
      filters: [{ name: kind, extensions: [extension] }],
    });
    return filePath || null;
  };
  const report = () =>
    reportText(state(), {
      arch: process.arch,
      electron: process.versions.electron,
      packaged: app.isPackaged,
      screens: screen.getAllDisplays().map(({ size, scaleFactor }) => ({ ...size, scale: scaleFactor })),
    });

  return {
    saveBackup: async () => {
      const file = await askWhereToSave(`${BRAND.slug}-backup-${today()}.json`, 'Backup', 'json');
      if (file) writeBackup(file, settings(), app.getVersion());
      return ok(file);
    },
    readBackup: async () => {
      const { filePaths } = await dialog.showOpenDialog(window, {
        properties: ['openFile'],
        filters: [{ name: 'Backup', extensions: ['json'] }],
      });
      return filePaths[0] ? backups.read(filePaths[0]) : ok(null);
    },
    restoreBackup: async (token) => {
      const taken = backups.take(token, settings());
      return taken.ok ? replaceSettings(taken.value) : taken;
    },
    getReport: async () => ok(report()),
    saveReport: async () => {
      const file = await askWhereToSave(`${BRAND.slug}-report-${today()}.txt`, 'Text', 'txt');
      if (file) writeFileSync(file, report());
      return ok(file);
    },
    checkForUpdate: () => updates.check(),
    downloadUpdate: async () => {
      const saved = await updates.download();
      if (saved.ok && dryRun) dryRun.note('show-in-folder', saved.value);
      else if (saved.ok) shell.showItemInFolder(saved.value);
      return saved;
    },
    openDataFolder: async () => {
      const folder = state().dataFolder;
      if (dryRun) dryRun.note('open-folder', folder);
      const problem = dryRun ? '' : await shell.openPath(folder);
      return problem ? fail(`The folder could not be opened. ${problem}`) : done;
    },
    openLink: async (target) => {
      if (dryRun) dryRun.note('open-link', LINKS[target]);
      else await shell.openExternal(LINKS[target]);
      return done;
    },
  };
}
