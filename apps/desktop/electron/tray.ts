import path from 'node:path';
import { BRAND, BUILT_IN_LOOKS, type AppState } from '@deskmood/core';
import { app, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron';
import { platform } from './os';

export type TrayActions = {
  open: () => void;
  applyLook: (id: string) => void;
  setPaused: (on: boolean) => void;
  setArranging: (on: boolean) => void;
  quit: () => void;
};

function trayImage() {
  const folder = app.isPackaged ? path.join(process.resourcesPath, 'tray') : path.join(app.getAppPath(), 'build', 'tray');
  const image = nativeImage.createFromPath(path.join(folder, platform === 'macos' ? 'trayTemplate.png' : 'tray.png'));
  if (platform === 'macos') image.setTemplateImage(true);
  return image;
}

export class AppTray {
  private readonly tray = new Tray(trayImage());
  private shown = '';

  constructor(private readonly actions: TrayActions) {
    this.tray.setToolTip(BRAND.name);
    // On a Mac a click opens the menu, as every other menu bar icon does.
    if (platform !== 'macos') this.tray.on('click', actions.open);
  }

  update({ settings, currentLook, arranging }: AppState): void {
    const looks = [...BUILT_IN_LOOKS, ...settings.customLooks].map(({ id, name }) => ({ id, name }));
    // The menu is rebuilt only when something in it changed, because rebuilding closes it.
    const content = JSON.stringify([looks, settings.activeLookId, currentLook?.name, settings.paused, arranging]);
    if (content === this.shown) return;
    this.shown = content;
    const lookItems = looks.map(
      ({ id, name }): MenuItemConstructorOptions => ({
        label: name,
        type: 'radio',
        checked: id === settings.activeLookId,
        click: () => this.actions.applyLook(id),
      }),
    );
    // Without this, a menu of radio items always shows one of them as chosen.
    const none: MenuItemConstructorOptions = { label: 'None', type: 'radio', checked: settings.activeLookId === null, enabled: false };
    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: `Open ${BRAND.name}`, click: this.actions.open },
        { label: `Look: ${currentLook?.name ?? 'none'}`, submenu: [none, ...lookItems] },
        { type: 'separator' },
        { label: 'Pause everything', type: 'checkbox', checked: settings.paused, click: (item) => this.actions.setPaused(item.checked) },
        { label: 'Arrange widgets', type: 'checkbox', checked: arranging, click: (item) => this.actions.setArranging(item.checked) },
        { type: 'separator' },
        { label: `Quit ${BRAND.name}`, click: this.actions.quit },
      ]),
    );
  }
}
