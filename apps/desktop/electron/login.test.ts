import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginItem } from './login';
import { tempFolder } from './testing/folder';

const fake = vi.hoisted(() => ({
  os: { platform: 'linux' },
  app: { isPackaged: true, getLoginItemSettings: vi.fn(), setLoginItemSettings: vi.fn() },
}));
vi.mock('electron', () => ({ app: fake.app }));
vi.mock('./os', () => fake.os);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('on Windows', () => {
  beforeEach(() => {
    fake.os.platform = 'windows';
  });

  it.each([
    [true, true, true],
    // Turned off in Task Manager: the Run entry stays, and is marked as disabled elsewhere.
    [true, false, false],
    // Another entry starts the app, but not the one written here.
    [false, true, false],
  ])('entry %s, allowed to start %s: %s', (openAtLogin, executableWillLaunchAtLogin, expected) => {
    fake.app.getLoginItemSettings.mockReturnValue({ openAtLogin, executableWillLaunchAtLogin });
    expect(new LoginItem(null).read()).toBe(expected);
  });
});

it('goes by openAtLogin on a Mac, which has no such second field', () => {
  fake.os.platform = 'macos';
  fake.app.getLoginItemSettings.mockReturnValue({ openAtLogin: true });
  expect(new LoginItem(null).read()).toBe(true);
});

describe('on Ubuntu', () => {
  let file = '';
  beforeEach(() => {
    fake.os.platform = 'linux';
    const config = tempFolder();
    vi.stubEnv('XDG_CONFIG_HOME', config);
    file = path.join(config, 'autostart', 'deskmood.desktop');
  });

  it('is on once written and off once removed', () => {
    const login = new LoginItem(null);
    expect(login.read()).toBe(false);
    login.write(true);
    expect(login.read()).toBe(true);
    login.write(false);
    expect(existsSync(file)).toBe(false);
    expect(login.read()).toBe(false);
  });

  it.each(['X-GNOME-Autostart-enabled=false', 'Hidden=true', 'Hidden = true'])('is off when a startup tool wrote %s', (line) => {
    const login = new LoginItem(null);
    login.write(true);
    const entry = readFileSync(file, 'utf8').replace('X-GNOME-Autostart-enabled=true', line);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, entry);
    expect(login.read()).toBe(false);
  });
});
