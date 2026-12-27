import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron, test as base, type ElectronApplication, type Page } from '@playwright/test';
import { BRAND, type WidgetId } from '@deskmood/core';
import { X11_SWITCH } from '../electron/x11';

const DESKTOP = resolve(__dirname, '..');

type PageName = 'Home' | 'Looks' | 'Widgets' | 'Sounds' | 'Monitor' | 'Rules' | 'Settings';

/** The real app on a settings folder of its own. It only writes down what it would change on this computer. */
export class Deskmood {
  readonly folder = mkdtempSync(join(tmpdir(), `${BRAND.slug}-e2e-`));
  private app: ElectronApplication | null = null;
  private control: Page | null = null;

  get window(): Page {
    if (!this.control) throw new Error('Open the app first.');
    return this.control;
  }

  async open(): Promise<Page> {
    const env = Object.fromEntries(Object.entries(process.env).flatMap(([name, value]) => (value === undefined ? [] : [[name, value]])));
    delete env.DESKMOOD_UI_URL;
    this.app = await _electron.launch({
      args: ['.', '--mute-audio', ...(process.platform === 'linux' ? [X11_SWITCH] : [])],
      cwd: DESKTOP,
      // Playwright turns the sandbox off unless asked, and people get the app with it on.
      chromiumSandbox: true,
      env: { ...env, DESKMOOD_DRY_RUN: '1', DESKMOOD_DATA_DIR: this.folder },
    });
    this.control = await this.page((address) => !address.includes('/widget/'));
    return this.control;
  }

  /** Opens the app and goes past the welcome page. */
  async openPastWelcome(): Promise<Page> {
    const window = await this.open();
    await window.getByRole('button', { name: 'Look around' }).click();
    return window;
  }

  async close(): Promise<void> {
    const app = this.app;
    this.app = null;
    this.control = null;
    await app?.close();
  }

  async go(page: PageName): Promise<void> {
    await this.window.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: page }).click();
    await this.window.getByRole('heading', { level: 1 }).first().waitFor();
  }

  widget(id: WidgetId): Promise<Page> {
    return this.page((address) => address.includes(`/widget/?id=${id}`));
  }

  /** Asks the system, because a hidden window still has a page. */
  async widgetShown(id: WidgetId): Promise<boolean> {
    if (!this.app) return false;
    return this.app.evaluate(
      ({ BrowserWindow }, address) => BrowserWindow.getAllWindows().some((w) => w.webContents.getURL().includes(address) && w.isVisible()),
      `/widget/?id=${id}`,
    );
  }

  file(name: string): string {
    return join(this.folder, name);
  }

  /** The changes the app would have made to this computer, oldest first. */
  changes(): string[] {
    const log = this.file('dry-run.log');
    return existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [];
  }

  /** For a failed test. The window may be gone, and that must not hide the real failure. */
  async photograph(file: string): Promise<void> {
    await this.control?.screenshot({ path: file }).catch(() => undefined);
  }

  private async page(matches: (address: string) => boolean): Promise<Page> {
    const { app } = this;
    if (!app) throw new Error('Open the app first.');
    const open = () => app.windows().find((page) => matches(page.url()));
    for (let page = open(); ; page = open()) {
      if (page) return page;
      await new Promise((next) => setTimeout(next, 100));
    }
  }
}

export const test = base.extend<{ deskmood: Deskmood }>({
  deskmood: async ({}, run, info) => {
    const deskmood = new Deskmood();
    await run(deskmood);
    if (info.status !== info.expectedStatus) {
      await deskmood.photograph(info.outputPath('window.png'));
    }
    await deskmood.close();
    rmSync(deskmood.folder, { recursive: true, force: true });
  },
});
export { expect } from '@playwright/test';
