/** How to install, photograph and remove the app on each system, the way a person would. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { X11_SWITCH } from '../apps/desktop/electron/x11.ts';
import { BRAND } from '../packages/core/src/brand.ts';

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', timeout: 300_000 });

async function until(condition, seconds) {
  for (let i = 0; i < seconds * 2; i++) {
    if (condition()) return true;
    await wait(500);
  }
  return condition();
}

const macos = {
  id: 'mac-arm64',
  app: `/Applications/${BRAND.name}.app/Contents/MacOS/${BRAND.name}`,

  async install(installer, check) {
    const bundle = `/Applications/${BRAND.name}.app`;
    const mount = join(process.env.RUNNER_TEMP, 'dmg');
    mkdirSync(mount, { recursive: true });
    run('/usr/bin/hdiutil', ['attach', '-nobrowse', '-readonly', '-mountpoint', mount, installer]);
    try {
      check('The disk image has a shortcut to Applications', existsSync(join(mount, 'Applications')));
      run('/usr/bin/ditto', [join(mount, `${BRAND.name}.app`), bundle]);
    } finally {
      run('/usr/bin/hdiutil', ['detach', mount]);
      rmdirSync(mount);
    }
    run('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle]);
    check('The signature is intact', true);
    if (process.env.VERIFY_MAC_RELEASE === 'true') {
      run('/usr/bin/xcrun', ['stapler', 'validate', bundle]);
      run('/usr/sbin/spctl', ['--assess', '--type', 'execute', bundle]);
      check('Gatekeeper accepts the installed app and its notarization ticket', true);
    }
    const chip = run('/usr/bin/lipo', ['-archs', this.app]).trim();
    check('The app is built for this chip', chip === (process.arch === 'arm64' ? 'arm64' : 'x86_64'), chip);
  },

  screenshot: (file) => run('/usr/sbin/screencapture', ['-x', file]),

  async uninstall(check) {
    check.skip('Uninstall', 'On a Mac the app is removed by dragging it to the Bin. There is no uninstaller to test.');
  },
};

const windowsHome = process.env.LOCALAPPDATA ?? '';
const windows = {
  id: 'windows-x64',
  app: join(windowsHome, 'Programs', BRAND.name, `${BRAND.name}.exe`),

  async install(installer, check) {
    run(installer, ['/S']);
    check('It installs for this user only, without administrator rights', await until(() => existsSync(this.app), 60), this.app);
    const uninstaller = join(windowsHome, 'Programs', BRAND.name, `Uninstall ${BRAND.name}.exe`);
    check('It comes with an uninstaller', existsSync(uninstaller));
  },

  screenshot(file) {
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms, System.Drawing',
      '$area = [System.Windows.Forms.SystemInformation]::VirtualScreen',
      '$image = New-Object System.Drawing.Bitmap $area.Width, $area.Height',
      '[System.Drawing.Graphics]::FromImage($image).CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)',
      '$image.Save($env:SCREENSHOT)',
    ].join('; ');
    execFileSync('powershell', ['-NoProfile', '-Command', script], { env: { ...process.env, SCREENSHOT: file }, timeout: 60_000 });
  },

  async uninstall(check) {
    const settings = join(process.env.APPDATA, BRAND.name);
    const hadSettings = existsSync(settings);
    run(join(windowsHome, 'Programs', BRAND.name, `Uninstall ${BRAND.name}.exe`), ['/S']);
    // The uninstaller copies itself elsewhere and returns at once, so wait for the result.
    check('Uninstalling removes the app', await until(() => !existsSync(this.app), 60));
    if (hadSettings) check('Uninstalling keeps your settings', existsSync(settings), settings);
    else check.skip('Uninstalling keeps your settings', `No settings folder was found at ${settings}.`);
  },
};

/** The command of an applications menu entry, without the places for files such as %U. */
export function menuCommand(entry) {
  const main = entry.split(/^\[/m).find((group) => group.startsWith('Desktop Entry]')) ?? '';
  const command = /^Exec=(.+)$/m.exec(main)?.[1];
  if (!command) throw new Error('The menu entry has no Exec line.');
  return command.split(/\s+/).filter((part) => part && !/^%[a-zA-Z]$/.test(part));
}

/** Chromium may rewrite its command line with spaces between the arguments, and the last choice is the one it uses. */
export const startedOnX11 = (commandLine) =>
  commandLine
    .split(/[\0\s]+/)
    .filter((arg) => /^--?ozone-platform=/.test(arg))
    .at(-1) === X11_SWITCH;

export const singleX11Process = (programs) => programs.length === 1 && startedOnX11(programs[0]);

const processIds = () => readdirSync('/proc').filter((name) => /^\d+$/.test(name));

/** The command lines of the app's main processes: not its pages and helpers, which have a type. */
function mainProcesses() {
  return processIds().flatMap((pid) => {
    try {
      if (readlinkSync(`/proc/${pid}/exe`) !== `/opt/${BRAND.name}/${BRAND.slug}`) return [];
      const command = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      return command === '' || command.includes('--type=') ? [] : [command];
    } catch {
      return []; // it ended, or belongs to someone else
    }
  });
}

function renderers() {
  return processIds().flatMap((pid) => {
    try {
      const command = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!command.startsWith(`/opt/${BRAND.name}/`) || !command.includes('--type=renderer')) return [];
      return [{ command, status: readFileSync(`/proc/${pid}/status`, 'utf8') }];
    } catch {
      return []; // the process ended while we were reading it
    }
  });
}

const linux = {
  id: 'linux-x64',
  app: `/usr/bin/${BRAND.slug}`,
  menuEntry: `/usr/share/applications/${BRAND.slug}.desktop`,

  async install(installer, check) {
    run('sudo', ['apt-get', 'install', '--yes', '--no-install-recommends', installer]);
    check('The app is in the applications menu', existsSync(this.menuEntry));
    const command = this.menuCommand();
    check('The menu entry opens the app on X11', startedOnX11(command.join('\0')), command.join(' '));
    if (existsSync('/sys/kernel/security/apparmor')) {
      check('The AppArmor profile is installed', existsSync(`/etc/apparmor.d/${BRAND.slug}`));
    } else {
      check.skip('The AppArmor profile is installed', 'AppArmor is not running on this machine.');
    }
  },

  menuCommand() {
    return menuCommand(readFileSync(this.menuEntry, 'utf8'));
  },

  /** The terminal launcher replaces itself, so no idle parent should remain. */
  whileRunningFromTerminal(check) {
    const programs = mainProcesses();
    check('A start from a terminal runs the app once, on X11', singleX11Process(programs), programs.join(' | ').replaceAll('\0', ' '));
  },

  /** Asks the kernel, not the app: a sandboxed page has its own process namespace and a system call filter. */
  whileRunning(check) {
    const programs = mainProcesses();
    check('A start from the menu runs the app once, on X11', singleX11Process(programs), programs.join(' | ').replaceAll('\0', ' '));
    const pages = renderers();
    const sandboxed = pages.filter(
      ({ command, status }) =>
        !command.includes('--no-sandbox') && /^NSpid:\s+\d+\s+\d+/m.test(status) && /^Seccomp:\s+2$/m.test(status),
    );
    check('Every page runs inside the Chromium sandbox', pages.length > 0 && sandboxed.length === pages.length, `${sandboxed.length} of ${pages.length}`);
  },

  screenshot: (file) => run('import', ['-window', 'root', file]),

  async uninstall(check) {
    run('sudo', ['apt-get', 'remove', '--yes', BRAND.slug]);
    check('Uninstalling removes the app', !existsSync(this.app) && !existsSync(`/opt/${BRAND.name}/${BRAND.slug}`));
  },
};

export const platform = { darwin: macos, win32: windows, linux }[process.platform];
