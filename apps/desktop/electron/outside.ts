import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { BRAND, WALLPAPER_SIZES, photoWarning, type AppState, type Settings } from '@deskmood/core';
import { app, dialog, nativeImage, screen, shell, type BrowserWindow } from 'electron';
import type { Backups } from './backup';
import { writeBackup } from './backup';
import type { Calls } from './calls';
import { platform } from './os';
import { isUsablePicture, pictureTypes } from './settings/picture';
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
  'saveWallpaper' | 'saveBackup' | 'readBackup' | 'restoreBackup' | 'getReport' | 'saveReport' | 'checkForUpdate' | 'downloadUpdate' | 'openDataFolder' | 'openLink'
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
    saveWallpaper: async (id, preset) => {
      const size = WALLPAPER_SIZES.find((item) => item.id === preset);
      if (!size) return fail('Choose a wallpaper size.');
      const root = app.isPackaged ? process.resourcesPath : path.resolve(app.getAppPath(), '../web/public');
      const source = id ? path.join(root, 'gallery', `${id}.jpg`) : (await dialog.showOpenDialog(window, {
        properties: ['openFile'],
        filters: [{ name: 'Pictures', extensions: pictureTypes(platform) }],
      })).filePaths[0];
      if (!source) return ok(false);
      if (!isUsablePicture(source, platform)) return fail('Choose a local picture.');
      const image = nativeImage.createFromPath(source);
      if (image.isEmpty()) return fail('This picture could not be opened.');
      const original = image.getSize();
      const warning = photoWarning(original, size);
      if (warning) {
        const { response } = await dialog.showMessageBox(window, {
          message: warning, buttons: ['Continue', 'Cancel'], defaultId: 1, cancelId: 1,
        });
        if (response !== 0) return ok(false);
      }
      const file = await askWhereToSave(`${id ?? BRAND.slug}-${preset}.png`, 'PNG', 'png');
      if (!file) return ok(false);
      if (file === source) return fail('Save the copy under a different name.');
      const scale = Math.min(original.width / size.width, original.height / size.height);
      const width = Math.max(1, Math.round(size.width * scale));
      const height = Math.max(1, Math.round(size.height * scale));
      const x = Math.floor((original.width - width) / 2);
      const y = Math.floor((original.height - height) / 2);
      const cropped = image.crop({ x, y, width, height });
      const png = cropped.resize({ width: size.width, height: size.height, quality: 'best' }).toPNG();
      if (!png.length) return fail('This picture could not be saved.');
      writeFileSync(file, png);
      return ok(true);
    },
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
      const saved = await updates.download(async () => {
        const { filePaths } = await dialog.showOpenDialog(window, {
          title: 'Choose another folder for the installer',
          message: 'Downloads cannot store the security information for this installer. Choose a folder on another drive.',
          buttonLabel: 'Save installer here',
          properties: ['openDirectory', 'createDirectory'],
        });
        return filePaths[0] ?? null;
      });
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
