import { readdir, readlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BRAND } from '@deskmood/core';
import type { Run } from './run';
import { uniqueSorted, type DesktopSystem, type Picture, type Support } from './types';

const BACKGROUND = 'org.gnome.desktop.background';
const INTERFACE = 'org.gnome.desktop.interface';

/** gsettings reads and prints values as GVariant text: a quoted string with backslash escapes. */
export const quote = (value: string): string => `'${value.replace(/[\\']/g, '\\$&')}'`;
export function unquote(text: string): string {
  const value = text.trim();
  const mark = value[0];
  if ((mark !== "'" && mark !== '"') || value.at(-1) !== mark) return value;
  return value.slice(1, -1).replace(/\\(.)/g, '$1');
}

const toPicture = (uri: string): Picture => {
  try {
    return { kind: 'file', file: fileURLToPath(uri, { windows: false }) };
  } catch {
    return { kind: 'unknown' };
  }
};

/** Ubuntu's own themes come in pairs. Older apps follow the theme name and not the light or dark setting. */
export function matchingTheme(theme: string, mode: 'light' | 'dark'): string {
  if (!/^(Yaru|Adwaita)/.test(theme)) return theme;
  const plain = theme.replace(/-dark$/, '');
  return mode === 'dark' ? `${plain}-dark` : plain;
}

/** The programs this user runs. Links of other users cannot be read, which leaves system services out. */
export async function readProcesses(root = '/proc'): Promise<string[]> {
  const ids = (await readdir(root)).filter((name) => /^\d+$/.test(name));
  const names = await Promise.all(
    ids.map(async (id) => {
      try {
        return path.posix.basename(await readlink(path.join(root, id, 'exe'))).replace(/ \(deleted\)$/, '');
      } catch {
        return '';
      }
    }),
  );
  return uniqueSorted(names);
}

export function linux(run: Run, desktopName = process.env['XDG_CURRENT_DESKTOP'] ?? ''): DesktopSystem {
  const get = async (schema: string, key: string) => unquote(await run('gsettings', ['get', schema, key]));
  const getOr = (schema: string, key: string, other: string) => get(schema, key).catch(() => other);
  const set = (schema: string, key: string, value: string) => run('gsettings', ['set', schema, key, quote(value)], { changes: true });

  const support = async (schema: string, key: string, detail: string): Promise<Support> => {
    if (desktopName && !/gnome|unity/i.test(desktopName)) {
      return { state: 'unavailable', detail: `${BRAND.name} can change this on the GNOME desktop only, and this computer runs ${desktopName}.` };
    }
    try {
      await get(schema, key);
      return { state: 'ready', detail };
    } catch {
      return { state: 'unavailable', detail: 'The GNOME settings tool did not answer, so this cannot be changed on this computer.' };
    }
  };

  return {
    async getWallpaper() {
      const uri = await get(BACKGROUND, 'picture-uri');
      const uriDark = await getOr(BACKGROUND, 'picture-uri-dark', uri);
      const fit = await get(BACKGROUND, 'picture-options');
      const plain = fit === 'none' || uri === '';
      const pictures: Picture[] = plain ? [{ kind: 'colour' }] : [toPicture(uri), toPicture(uriDark || uri)];
      return { pictures, options: { fit, uri, uriDark }, exact: pictures.every((p) => p.kind !== 'unknown') };
    },

    async setWallpaper({ pictures, options }) {
      const first = pictures[0];
      if (!first || first.kind === 'unknown') return;
      const address = (p: Picture | undefined, plain: string | undefined) =>
        p?.kind === 'file' ? pathToFileURL(p.file, { windows: false }).href : (plain ?? '');
      await set(BACKGROUND, 'picture-uri', address(first, options['uri']));
      await set(BACKGROUND, 'picture-uri-dark', address(pictures[1] ?? first, options['uriDark']));
      await set(BACKGROUND, 'picture-options', options['fit'] ?? 'zoom');
    },

    async getAppearance() {
      const scheme = await get(INTERFACE, 'color-scheme');
      const theme = await getOr(INTERFACE, 'gtk-theme', '');
      return { mode: scheme === 'prefer-dark' ? 'dark' : 'light', options: { scheme, theme } };
    },

    async setAppearance({ mode, options }) {
      const theme = options['theme'] ?? matchingTheme(await getOr(INTERFACE, 'gtk-theme', ''), mode);
      await set(INTERFACE, 'color-scheme', options['scheme'] ?? (mode === 'dark' ? 'prefer-dark' : 'default'));
      if (theme) await set(INTERFACE, 'gtk-theme', theme);
    },

    runningApps: () => readProcesses(),

    async limits() {
      return {
        wallpaper: await support(BACKGROUND, 'picture-uri', 'Changes the light and the dark wallpaper on every screen.'),
        appearance: await support(INTERFACE, 'color-scheme', 'Changes light and dark mode for the desktop and the apps that follow it.'),
      };
    },
  };
}
