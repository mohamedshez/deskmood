import path from 'node:path';
import { z } from 'zod';
import { readMonitors, writeMonitors } from './windows-monitors';
import type { Run } from './run';
import { dimensions, uniqueSorted, type DesktopSystem, type Picture, type Wallpaper } from './types';

const TIMEOUT_MS = 20_000;

export const READ = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$desktop = Get-ItemProperty 'HKCU:\\Control Panel\\Desktop'
$kind = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers'
$theme = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
@{ file = $desktop.WallPaper; style = $desktop.WallpaperStyle; tile = $desktop.TileWallpaper; kind = $kind.BackgroundType; apps = $theme.AppsUseLightTheme; system = $theme.SystemUsesLightTheme } | ConvertTo-Json -Compress
`;

/** Left alone, Windows PowerShell prints an error as a record of several lines, and its last line is not the reason. */
const orReason = (script: string) => `try {${script}} catch {
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Console]::Error.WriteLine(($_.Exception.Message -replace '\\s+', ' '))
exit 1
}
`;

// Only use the old shared setting if Windows independently confirms a single screen.
const singleScreen = `
Add-Type -AssemblyName System.Windows.Forms
if ([System.Windows.Forms.Screen]::AllScreens.Length -ne 1) { throw 'Windows could not identify each monitor. No wallpaper was changed.' }
`;
const READ_MONITORS = orReason(`
try {
${readMonitors}
} catch {
${singleScreen}
${READ}
}
`);
const SET_MONITORS = orReason(writeMonitors);

const screensSchema = z.array(z.string().trim().min(1)).refine((ids) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length);
const positionSchema = z.number().int().min(0).max(5);
const monitorsSchema = z.object({
  monitors: z.array(z.object({ screen: z.string(), size: dimensions.optional(), file: z.string().nullable() })),
  position: positionSchema,
  kind: z.number().nullable(),
});

/** Action 20 sets the wallpaper. Flags 3 save it and tell other programs. An empty path shows the plain colour. */
export const SET_WALLPAPER = orReason(`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
${singleScreen}
$desktop = 'HKCU:\\Control Panel\\Desktop'
Set-ItemProperty $desktop WallpaperStyle $env:DESKMOOD_STYLE
Set-ItemProperty $desktop TileWallpaper $env:DESKMOOD_TILE
Add-Type -Namespace Desktop -Name Wallpaper -MemberDefinition '[DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)] public static extern bool SystemParametersInfo(uint action, uint size, string value, uint flags);'
if (-not [Desktop.Wallpaper]::SystemParametersInfo(20, 0, [string]$env:DESKMOOD_PICTURE, 3)) { throw 'Windows refused the picture.' }
`);

export const SET_APPEARANCE = orReason(`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$theme = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
if (-not (Test-Path $theme)) { New-Item $theme -Force | Out-Null }
Set-ItemProperty $theme AppsUseLightTheme ([int]$env:DESKMOOD_APPS) -Type DWord
Set-ItemProperty $theme SystemUsesLightTheme ([int]$env:DESKMOOD_SYSTEM) -Type DWord
Add-Type -Namespace Desktop -Name Broadcast -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr window, uint message, UIntPtr wParam, string lParam, uint flags, uint timeout, out UIntPtr result);'
$result = [UIntPtr]::Zero
[Desktop.Broadcast]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [UIntPtr]::Zero, 'ImmersiveColorSet', 2, 1000, [ref]$result) | Out-Null
`);

export const READ_PROGRAMS = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Get-CimInstance Win32_Process -Filter "SessionId <> 0 AND ProcessId <> $PID" -Property Name | ForEach-Object { $_.Name }
`;


const readSchema = z.object({
  file: z.string().nullable(),
  style: z.coerce.string().nullable(),
  tile: z.coerce.string().nullable(),
  kind: z.number().nullable(),
  apps: z.number().nullable(),
  system: z.number().nullable(),
});

/** Programs in tasklist's CSV. Session 0 holds system services, which nobody writes a rule about. */
const tasks = (csv: string): { name: string; pid: string }[] =>
  csv.split(/\r?\n/).flatMap((line) => {
    const [name, pid = '', , session] = [...line.matchAll(/"([^"]*)"/g)].map((match) => match[1] ?? '');
    return name && session !== '0' ? [{ name, pid }] : [];
  });
export const parseTasklist = (csv: string): string[] => uniqueSorted(tasks(csv).map(({ name }) => name));

/** tasklist writes in the console's old code page, so only plain names arrive whole. A "?" stands for a lost letter. */
const isPlain = (name: string) => /^[ -~]+$/.test(name) && !name.includes('?');

export function windows(run: Run, systemRoot = process.env['SystemRoot'] ?? 'C:\\Windows'): DesktopSystem {
  // Full paths, so a program with the same name in the current folder is never started instead.
  const system32 = path.win32.join(systemRoot, 'System32');
  const powershell = (script: string, env: Record<string, string> = {}, changes = false) =>
    run(
      path.win32.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { env, changes, timeoutMs: TIMEOUT_MS },
    );
  let special = { tasks: '', names: [] as string[] };
  const read = async () => readSchema.parse(JSON.parse(await powershell(READ)));

  return {
    async getWallpaper(): Promise<Wallpaper> {
      const response = JSON.parse(await powershell(READ_MONITORS));
      if (response.monitors !== undefined) {
        const { monitors, position, kind } = monitorsSchema.parse(response);
        const screens = screensSchema.parse(monitors.map((monitor) => monitor.screen));
        const pictures = monitors.map(({ file }): Picture => file ? { kind: 'file', file } : { kind: 'colour' });
        const sizes = new Map(monitors.flatMap(({ screen, size }) => size ? [[screen, size] as const] : []));
        return { screens, pictures, ...(sizes.size && { sizes }), options: { position: String(position) }, exact: (kind ?? 0) < 2 };
      }
      const { file, style, tile, kind } = readSchema.parse(response);
      const plain = !file || kind === 1;
      const pictures: Picture[] = [plain ? { kind: 'colour' } : { kind: 'file', file }];
      // Kind 2 is a slideshow and 3 is Spotlight: only the picture showing now can be put back.
      return { pictures, options: { style: style ?? '10', tile: tile ?? '0' }, exact: plain || (kind ?? 0) < 2 };
    },

    async setWallpaper({ pictures, options, screens }) {
      if (screens) {
        const ids = screensSchema.parse(screens);
        if (ids.length !== pictures.length) throw new Error('Each monitor needs its own wallpaper entry.');
        const changes = pictures.flatMap((p, index) =>
          p.kind === 'unknown' ? [] : [{ screen: ids[index], file: p.kind === 'file' ? p.file : '' }],
        );
        if (!changes.length) return;
        const legacyFit: Record<string, number> = { '0': 0, '2': 2, '6': 3, '10': 4, '22': 5 };
        const fit = options['tile'] === '1' ? 1 : legacyFit[options['style'] ?? '10'];
        const position = positionSchema.parse(Number(options['position'] ?? fit ?? 4));
        await powershell(SET_MONITORS, { DESKMOOD_MONITORS: JSON.stringify(changes), DESKMOOD_POSITION: String(position) }, true);
        return;
      }
      const first = pictures[0];
      if (!first || first.kind === 'unknown') return;
      const file = first.kind === 'file' ? first.file : '';
      await powershell(SET_WALLPAPER, { DESKMOOD_PICTURE: file, DESKMOOD_STYLE: options['style'] ?? '10', DESKMOOD_TILE: options['tile'] ?? '0' }, true);
    },

    async getAppearance() {
      const { apps, system } = await read();
      return { mode: apps === 0 ? 'dark' : 'light', options: { apps: String(apps ?? 1), system: String(system ?? 1) } };
    },

    async setAppearance({ mode, options }) {
      const light = mode === 'light' ? '1' : '0';
      await powershell(SET_APPEARANCE, { DESKMOOD_APPS: options['apps'] ?? light, DESKMOOD_SYSTEM: options['system'] ?? light }, true);
    },

    async runningApps() {
      const csv = await run(path.win32.join(system32, 'tasklist.exe'), ['/fo', 'csv', '/nh'], { timeoutMs: TIMEOUT_MS });
      const damaged = tasks(csv).filter(({ name }) => !isPlain(name));
      if (damaged.length === 0) return parseTasklist(csv);
      // PowerShell knows the real names but is slow, so it is asked only when these programs change.
      const now = damaged.map(({ name, pid }) => `${pid} ${name}`).join('\n');
      if (special.tasks !== now) {
        try {
          const names = (await powershell(READ_PROGRAMS)).split(/\r?\n/).filter((name) => name && !isPlain(name));
          special = { tasks: now, names };
        } catch {
          return parseTasklist(csv);
        }
      }
      return uniqueSorted([...parseTasklist(csv).filter(isPlain), ...special.names]);
    },

    async limits() {
      return {
        wallpaper: {
          state: 'ready',
          detail: 'Restores each monitor’s original picture. Choose a slideshow or Spotlight again in Windows settings.',
        },
        appearance: { state: 'ready', detail: 'Changes light and dark mode for apps and for the taskbar.' },
      };
    },
  };
}
