import { BRAND } from '@livery/core';
import { z } from 'zod';
import type { Run } from './run';
import { uniqueSorted, type DesktopSystem, type Picture } from './types';

const OSASCRIPT = '/usr/bin/osascript';
/** Long enough for someone to read and answer the permission question macOS shows. */
const PERMISSION_TIMEOUT_MS = 60_000;

/**
 * Since macOS 14 this file is reported for moving and system wallpapers, whatever is really on screen.
 * NSWorkspace is used rather than System Events because it needs no permission and covers every screen.
 */
export const PLACEHOLDER = '/System/Library/CoreServices/DefaultDesktop.heic';

export const READ_WALLPAPER = `
ObjC.import('AppKit');
function run() {
  const screens = $.NSScreen.screens;
  const files = [];
  for (let i = 0; i < screens.count; i++) {
    const url = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen(screens.objectAtIndex(i));
    files.push(url.isNil() ? null : ObjC.unwrap(url.path));
  }
  return JSON.stringify(files);
}`;

export const SET_WALLPAPER = `
ObjC.import('AppKit');
function run(argv) {
  const files = JSON.parse(argv[0]);
  const screens = $.NSScreen.screens;
  const options = $.NSMutableDictionary.dictionary;
  options.setObjectForKey($.NSNumber.numberWithInt(3), $.NSWorkspaceDesktopImageScalingKey);
  options.setObjectForKey($.NSNumber.numberWithBool(true), $.NSWorkspaceDesktopImageAllowClippingKey);
  for (let i = 0; i < screens.count; i++) {
    const file = i < files.length ? files[i] : files[0];
    if (!file) continue;
    const error = Ref();
    const done = $.NSWorkspace.sharedWorkspace.setDesktopImageURLForScreenOptionsError(
      $.NSURL.fileURLWithPath(file), screens.objectAtIndex(i), options, error);
    if (!done) throw new Error('macOS refused the picture for screen ' + (i + 1) + '.');
  }
}`;

export const READ_APPEARANCE = `
ObjC.import('Foundation');
function run() {
  const defaults = $.NSUserDefaults.standardUserDefaults;
  const style = defaults.stringForKey('AppleInterfaceStyle');
  return JSON.stringify({
    dark: !style.isNil() && ObjC.unwrap(style) === 'Dark',
    auto: Boolean(defaults.boolForKey('AppleInterfaceStyleSwitchesAutomatically')),
  });
}`;

export const SET_APPEARANCE = `
function run(argv) {
  Application('System Events').appearancePreferences.darkMode = argv[0] === 'dark';
}`;

export const READ_APPS = `
ObjC.import('AppKit');
function run() {
  const apps = $.NSWorkspace.sharedWorkspace.runningApplications;
  const names = [];
  for (let i = 0; i < apps.count; i++) {
    const app = apps.objectAtIndex(i);
    if (Number(app.activationPolicy) !== 2 && !app.localizedName.isNil()) names.push(ObjC.unwrap(app.localizedName));
  }
  return JSON.stringify(names);
}`;

const script = (source: string, ...args: string[]) => ['-l', 'JavaScript', '-e', source, ...args];

const NO_OPTIONS: Record<string, string> = {};

/** Darwin 23 is macOS 14. */
export function macos(run: Run, darwinMajor: number): DesktopSystem {
  return {
    async getWallpaper() {
      const files = z.array(z.string().nullable()).parse(JSON.parse(await run(OSASCRIPT, script(READ_WALLPAPER))));
      const pictures = files.map((file): Picture => (file ? { kind: 'file', file } : { kind: 'unknown' }));
      const hidden = files.length === 0 || files.some((file) => !file || (file === PLACEHOLDER && darwinMajor >= 23));
      return { pictures, options: {}, exact: !hidden };
    },

    async setWallpaper({ pictures }) {
      const files = pictures.map((p) => (p.kind === 'file' ? p.file : null));
      if (files.every((file) => file === null)) return;
      await run(OSASCRIPT, script(SET_WALLPAPER, JSON.stringify(files)), { changes: true });
    },

    async getAppearance() {
      const found = z.object({ dark: z.boolean(), auto: z.boolean() }).parse(JSON.parse(await run(OSASCRIPT, script(READ_APPEARANCE))));
      return { mode: found.dark ? 'dark' : 'light', options: found.auto ? { auto: '1' } : NO_OPTIONS };
    },

    async setAppearance({ mode }) {
      try {
        await run(OSASCRIPT, script(SET_APPEARANCE, mode), { changes: true, timeoutMs: PERMISSION_TIMEOUT_MS });
      } catch (error) {
        if (error instanceof Error && /-1743|not auth/i.test(error.message)) {
          throw new Error(
            `macOS did not let ${BRAND.name} change light or dark mode. Allow System Events for ${BRAND.name} in System Settings, Privacy & Security, Automation.`,
          );
        }
        throw error;
      }
    },

    async runningApps() {
      return uniqueSorted(z.array(z.string()).parse(JSON.parse(await run(OSASCRIPT, script(READ_APPS)))));
    },

    async limits() {
      return {
        wallpaper: {
          state: 'ready',
          detail: 'Changes every screen, on the desktop space you can see. A moving macOS wallpaper has to be chosen again by you afterwards.',
        },
        appearance: {
          state: 'ready',
          detail: `The first time, macOS asks whether ${BRAND.name} may control System Events. Light and dark mode need that permission.`,
        },
      };
    },
  };
}
