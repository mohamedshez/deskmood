import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { BRAND } from '@deskmood/core';
import { HIDDEN, autostartEntry, autostartIsOn } from './autostart';
import { platform } from './os';
import type { DryRun } from './os/run';

const autostartFile = () =>
  path.join(process.env['XDG_CONFIG_HOME'] || path.join(os.homedir(), '.config'), 'autostart', `${BRAND.slug}.desktop`);

/** Opening at login. Left alone in development, where it would register Electron itself. */
export class LoginItem {
  constructor(private readonly dryRun: DryRun | null) {}

  get openedAtLogin(): boolean {
    return process.argv.includes(HIDDEN) || (platform === 'macos' && app.getLoginItemSettings().wasOpenedAtLogin);
  }

  /** What the system says, which the user may have changed there, or null when it is not ours to know. */
  read(): boolean | null {
    if (!app.isPackaged || this.dryRun) return null;
    if (platform === 'linux') return existsSync(autostartFile()) && autostartIsOn(readFileSync(autostartFile(), 'utf8'));
    const { openAtLogin, executableWillLaunchAtLogin } = app.getLoginItemSettings({ args: [HIDDEN] });
    // Turning the app off in Task Manager or Windows Settings leaves its entry in place. Only the second field knows.
    return openAtLogin && (platform !== 'windows' || executableWillLaunchAtLogin);
  }

  write(on: boolean): void {
    if (this.dryRun) return this.dryRun.note('open-at-login', { on });
    if (!app.isPackaged) throw new Error('Only the installed app can open at login.');
    if (platform !== 'linux') return app.setLoginItemSettings({ openAtLogin: on, args: [HIDDEN] });
    const file = autostartFile();
    if (!on) return rmSync(file, { force: true });
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, autostartEntry(process.execPath));
  }
}
