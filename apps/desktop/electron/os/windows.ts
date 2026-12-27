import path from 'node:path';
import { z } from 'zod';
import type { Run } from './run';
import { uniqueSorted, type DesktopSystem, type Picture } from './types';

const TIMEOUT_MS = 20_000;

export const READ = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$desktop = Get-ItemProperty 'HKCU:\\Control Panel\\Desktop'
$kind = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Wallpapers'
$theme = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
@{ file = $desktop.WallPaper; style = $desktop.WallpaperStyle; tile = $desktop.TileWallpaper; kind = $kind.BackgroundType; apps = $theme.AppsUseLightTheme; system = $theme.SystemUsesLightTheme } | ConvertTo-Json -Compress
`;

/** Action 20 sets the wallpaper. Flags 3 save it and tell other programs. An empty path shows the plain colour. */
export const SET_WALLPAPER = `
$ErrorActionPreference = 'Stop'
$desktop = 'HKCU:\\Control Panel\\Desktop'
Set-ItemProperty $desktop WallpaperStyle $env:LIVERY_STYLE
Set-ItemProperty $desktop TileWallpaper $env:LIVERY_TILE
Add-Type -Namespace Desktop -Name Wallpaper -MemberDefinition '[DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)] public static extern bool SystemParametersInfo(uint action, uint size, string value, uint flags);'
if (-not [Desktop.Wallpaper]::SystemParametersInfo(20, 0, [string]$env:LIVERY_PICTURE, 3)) { throw 'Windows refused the picture.' }
`;

export const SET_APPEARANCE = `
$ErrorActionPreference = 'Stop'
$theme = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
if (-not (Test-Path $theme)) { New-Item $theme -Force | Out-Null }
Set-ItemProperty $theme AppsUseLightTheme ([int]$env:LIVERY_APPS) -Type DWord
Set-ItemProperty $theme SystemUsesLightTheme ([int]$env:LIVERY_SYSTEM) -Type DWord
Add-Type -Namespace Desktop -Name Broadcast -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr window, uint message, UIntPtr wParam, string lParam, uint flags, uint timeout, out UIntPtr result);'
$result = [UIntPtr]::Zero
[Desktop.Broadcast]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [UIntPtr]::Zero, 'ImmersiveColorSet', 2, 1000, [ref]$result) | Out-Null
`;

const readSchema = z.object({
  file: z.string().nullable(),
  style: z.coerce.string().nullable(),
  tile: z.coerce.string().nullable(),
  kind: z.number().nullable(),
  apps: z.number().nullable(),
  system: z.number().nullable(),
});

/** Program names from tasklist's CSV. Session 0 holds system services, which nobody writes a rule about. */
export const parseTasklist = (csv: string): string[] =>
  uniqueSorted(
    csv.split(/\r?\n/).flatMap((line) => {
      const [name, , , session] = [...line.matchAll(/"([^"]*)"/g)].map((match) => match[1] ?? '');
      return name && session !== '0' ? [name] : [];
    }),
  );

export function windows(run: Run, systemRoot = process.env['SystemRoot'] ?? 'C:\\Windows'): DesktopSystem {
  // Full paths, so a program with the same name in the current folder is never started instead.
  const system32 = path.win32.join(systemRoot, 'System32');
  const powershell = (script: string, env: Record<string, string> = {}, changes = false) =>
    run(
      path.win32.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { env, changes, timeoutMs: TIMEOUT_MS },
    );
  const read = async () => readSchema.parse(JSON.parse(await powershell(READ)));

  return {
    async getWallpaper() {
      const { file, style, tile, kind } = await read();
      const plain = !file || kind === 1;
      const pictures: Picture[] = [plain ? { kind: 'colour' } : { kind: 'file', file }];
      // Kind 2 is a slideshow and 3 is Spotlight: only the picture showing now can be put back.
      return { pictures, options: { style: style ?? '10', tile: tile ?? '0' }, exact: plain || (kind ?? 0) < 2 };
    },

    async setWallpaper({ pictures, options }) {
      const first = pictures[0];
      if (!first || first.kind === 'unknown') return;
      const file = first.kind === 'file' ? first.file : '';
      await powershell(SET_WALLPAPER, { LIVERY_PICTURE: file, LIVERY_STYLE: options['style'] ?? '10', LIVERY_TILE: options['tile'] ?? '0' }, true);
    },

    async getAppearance() {
      const { apps, system } = await read();
      return { mode: apps === 0 ? 'dark' : 'light', options: { apps: String(apps ?? 1), system: String(system ?? 1) } };
    },

    async setAppearance({ mode, options }) {
      const light = mode === 'light' ? '1' : '0';
      await powershell(SET_APPEARANCE, { LIVERY_APPS: options['apps'] ?? light, LIVERY_SYSTEM: options['system'] ?? light }, true);
    },

    async runningApps() {
      return parseTasklist(await run(path.win32.join(system32, 'tasklist.exe'), ['/fo', 'csv', '/nh'], { timeoutMs: TIMEOUT_MS }));
    },

    async limits() {
      return {
        wallpaper: {
          state: 'ready',
          detail: 'Puts the same picture on every screen. A slideshow, Spotlight or a different picture per screen has to be chosen again by you afterwards.',
        },
        appearance: { state: 'ready', detail: 'Changes light and dark mode for apps and for the taskbar.' },
      };
    },
  };
}
