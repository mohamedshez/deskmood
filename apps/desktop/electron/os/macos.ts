import { BRAND } from '@deskmood/core';
import { z } from 'zod';
import type { Run } from './run';
import { dimensions, macFitSchema, uniqueSorted, type DesktopSystem, type Picture } from './types';

const OSASCRIPT = '/usr/bin/osascript';
/** Long enough for someone to read and answer the permission question macOS shows. */
const PERMISSION_TIMEOUT_MS = 60_000;

/**
 * Since macOS 14 this file is reported for moving and system wallpapers, whatever is really on screen.
 * NSWorkspace is used rather than System Events because it needs no permission and covers every screen.
 */
export const PLACEHOLDER = '/System/Library/CoreServices/DefaultDesktop.heic';

/** The number of a display can change when it is connected again. Its UUID stays the same. */
const DISPLAY_ID = `
ObjC.import('AppKit');
ObjC.bindFunction('CGDisplayCreateUUIDFromDisplayID', ['@', ['unsigned int']]);
ObjC.bindFunction('CFUUIDCreateString', ['@', ['void *', '@']]);
function displayId(screen) {
  const number = ObjC.unwrap(screen.deviceDescription.objectForKey('NSScreenNumber'));
  const uuid = $.CGDisplayCreateUUIDFromDisplayID(number);
  return uuid.isNil() ? 'display-' + number : ObjC.unwrap($.CFUUIDCreateString(null, uuid));
}`;

export const READ_WALLPAPER = `${DISPLAY_ID}
function readFit(screen) {
  const options = $.NSWorkspace.sharedWorkspace.desktopImageOptionsForScreen(screen);
  if (options.isNil()) return;
  const scaling = options.objectForKey($.NSWorkspaceDesktopImageScalingKey);
  const clipping = options.objectForKey($.NSWorkspaceDesktopImageAllowClippingKey);
  const fit = {};
  if (!scaling.isNil()) fit.scaling = ObjC.unwrap(scaling);
  if (!clipping.isNil()) fit.clipping = Boolean(ObjC.unwrap(clipping));
  const fill = options.objectForKey($.NSWorkspaceDesktopImageFillColorKey);
  if (!fill.isNil()) {
    const rgb = fill.colorUsingColorSpaceName($.NSCalibratedRGBColorSpace);
    if (!rgb.isNil()) fit.fill = [rgb.redComponent, rgb.greenComponent, rgb.blueComponent, rgb.alphaComponent];
  }
  return fit;
}
function run() {
  const screens = $.NSScreen.screens;
  const found = [];
  for (let i = 0; i < screens.count; i++) {
    const screen = screens.objectAtIndex(i);
    const url = $.NSWorkspace.sharedWorkspace.desktopImageURLForScreen(screen);
    const size = screen.convertRectToBacking(screen.frame).size;
    found.push({ screen: displayId(screen), size, file: url.isNil() ? null : ObjC.unwrap(url.path), macFit: readFit(screen) });
  }
  return JSON.stringify(found);
}`;

/** Takes the files, and optionally the displays they belong to. Other displays are then left alone. */
export const SET_WALLPAPER = `${DISPLAY_ID}
function run(argv) {
  const files = JSON.parse(argv[0]);
  const ids = argv.length > 1 ? JSON.parse(argv[1]) : null;
  const screens = $.NSScreen.screens;
  const fits = argv.length > 2 ? JSON.parse(argv[2]) : [];
  for (let i = 0; i < screens.count; i++) {
    const index = ids ? ids.indexOf(displayId(screens.objectAtIndex(i))) : i < files.length ? i : 0;
    const file = files[index];
    if (!file) continue;
    const fit = fits[index] || { scaling: 3, clipping: true };
    const options = $.NSMutableDictionary.dictionary;
    if (fit.scaling !== undefined) options.setObjectForKey($.NSNumber.numberWithInt(fit.scaling), $.NSWorkspaceDesktopImageScalingKey);
    if (fit.clipping !== undefined) options.setObjectForKey($.NSNumber.numberWithBool(fit.clipping), $.NSWorkspaceDesktopImageAllowClippingKey);
    if (fit.fill) {
      const c = fit.fill;
      const colour = $.NSColor.colorWithCalibratedRedGreenBlueAlpha(c[0], c[1], c[2], c[3]);
      options.setObjectForKey(colour, $.NSWorkspaceDesktopImageFillColorKey);
    }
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

const foundFile = z.string().nullable();
/** Each entry names its display. A plain list of files is understood too. */
const foundWallpapers = z.union([z.array(z.object({ screen: z.string(), size: dimensions.optional(), file: foundFile, macFit: macFitSchema.optional() })), z.array(foundFile)]);

/** Darwin 23 is macOS 14. */
export function macos(run: Run, darwinMajor: number): DesktopSystem {
  return {
    async getWallpaper() {
      const found = foundWallpapers.parse(JSON.parse(await run(OSASCRIPT, script(READ_WALLPAPER))));
      const files = found.map((entry) => (typeof entry === 'object' && entry ? entry.file : entry));
      const screens = found.flatMap((entry) => (typeof entry === 'object' && entry ? [entry.screen] : []));
      const sizes = new Map<string, { width: number; height: number }>();
      for (const entry of found) if (typeof entry === 'object' && entry?.size) sizes.set(entry.screen, entry.size);
      const pictures = files.map((file, index): Picture => {
        const entry = found[index];
        const macFit = typeof entry === 'object' && entry?.macFit;
        return file ? { kind: 'file', file, ...(macFit && { macFit }) } : { kind: 'unknown' };
      });
      const hidden = files.length === 0 || files.some((file) => !file || (file === PLACEHOLDER && darwinMajor >= 23));
      return { pictures, ...(sizes.size && { sizes }), screens: screens.length === files.length ? screens : undefined, options: {}, exact: !hidden };
    },

    async setWallpaper({ pictures, screens }) {
      const files = pictures.map((p) => (p.kind === 'file' ? p.file : null));
      if (files.every((file) => file === null)) return;
      const fits = pictures.map((p) => p.kind === 'file' ? p.macFit : undefined);
      const args = [JSON.stringify(files)];
      if (fits.some(Boolean)) args.push(JSON.stringify(screens ?? null), JSON.stringify(fits));
      else if (screens) args.push(JSON.stringify(screens));
      await run(OSASCRIPT, script(SET_WALLPAPER, ...args), { changes: true });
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
