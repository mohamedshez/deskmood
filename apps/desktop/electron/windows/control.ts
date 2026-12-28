import path from 'node:path';
import { BRAND } from '@deskmood/core';
import { app, BrowserWindow, nativeTheme } from 'electron';
import { platform } from '../os';
import { lockContents, prepareSession, safePreferences, uiOrigin } from '../security';

type Options = {
  register: (window: BrowserWindow) => void;
  visibilityChanged: () => void;
  keepOnClose: () => boolean;
  failed: (message: string) => void;
};

/** The main window. It draws wallpapers and plays sounds, so it is hidden and not closed. */
export class ControlWindow {
  readonly window: BrowserWindow;
  quitting = false;

  constructor(private readonly options: Options) {
    prepareSession(null);
    const window = new BrowserWindow({
      title: BRAND.name,
      icon: path.join(app.getAppPath(), 'ui', app.isPackaged ? 'out' : 'public', 'midnight.png'),
      width: 1120,
      height: 760,
      minWidth: 900,
      minHeight: 620,
      show: false,
      backgroundColor: nativeTheme.shouldUseDarkColors ? '#17191b' : '#fbfbf9',
      titleBarStyle: platform === 'macos' ? 'hiddenInset' : 'default',
      autoHideMenuBar: true,
      webPreferences: { ...safePreferences(), backgroundThrottling: false },
    });
    this.window = window;
    lockContents(window.webContents);
    options.register(window);
    for (const event of ['show', 'hide', 'minimize', 'restore'] as const) window.on(event as 'show', options.visibilityChanged);
    window.on('close', (event) => {
      if (this.quitting) return;
      event.preventDefault();
      if (options.keepOnClose()) this.hide();
      else app.quit();
    });
    window.webContents.on('render-process-gone', (_event, { reason }) => {
      if (this.quitting || reason === 'clean-exit') return;
      options.failed('The control window stopped working and was opened again.');
      this.load();
    });
  }

  load(): void {
    this.window.loadURL(`${uiOrigin()}/`).catch(() => this.options.failed('The control window could not be loaded.'));
  }

  get visible(): boolean {
    return !this.window.isDestroyed() && this.window.isVisible() && !this.window.isMinimized();
  }

  show(): void {
    if (platform === 'macos') void app.dock?.show();
    if (this.window.isMinimized()) this.window.restore();
    this.window.show();
    this.window.focus();
  }

  hide(): void {
    this.window.hide();
    if (platform === 'macos') app.dock?.hide();
  }
}
