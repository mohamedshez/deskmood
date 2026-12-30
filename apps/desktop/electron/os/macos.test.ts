import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import * as mac from './macos';
import type { Run } from './run';
import type { Wallpaper } from './types';

type Settings = { scaling?: number; clipping?: boolean; fill?: number[] };
type Screen = { id: number; size?: { width: number; height: number }; file: string | null; settings?: Settings };

const text = (value: string | null) => ({ isNil: () => value === null, value });

/** Runs a script against displays that exist only here. Display 9 has no lasting identifier. */
function runScript(source: string, screens: Screen[], args: string[] = []): string | undefined {
  const colour = ([redComponent, greenComponent, blueComponent, alphaComponent]: number[]) => ({
    isNil: () => false,
    colorUsingColorSpaceName: () => ({ isNil: () => false, redComponent, greenComponent, blueComponent, alphaComponent }),
  });
  const $ = {
    NSWorkspaceDesktopImageScalingKey: 'scaling',
    NSWorkspaceDesktopImageAllowClippingKey: 'clipping',
    NSWorkspaceDesktopImageFillColorKey: 'fill',
    NSColor: { colorWithCalibratedRedGreenBlueAlpha: (...values: number[]) => values },
    NSScreen: {
      screens: {
        count: screens.length,
        objectAtIndex: (index: number) => ({ screen: screens[index], convertRectToBacking: () => ({ size: screens[index]?.size }), deviceDescription: { objectForKey: () => ({ value: screens[index]?.id }) } }),
      },
    },
    NSWorkspace: {
      sharedWorkspace: {
        desktopImageURLForScreen: ({ screen }: { screen: Screen }) => ({ isNil: () => screen.file === null, path: text(screen.file) }),
        desktopImageOptionsForScreen: ({ screen }: { screen: Screen }) => ({
          isNil: () => !screen.settings,
          objectForKey: (key: keyof Settings) => {
            const value = screen.settings?.[key];
            return Array.isArray(value) ? colour(value) : { isNil: () => value === undefined, value };
          },
        }),
        setDesktopImageURLForScreenOptionsError: (file: string, { screen }: { screen: Screen }, options: { values: Settings }) => {
          screen.settings = options.values;
          screen.file = file;
          return true;
        },
      },
    },
    NSMutableDictionary: {
      get dictionary() {
        const values: Record<string, unknown> = {};
        return { values, setObjectForKey: (value: unknown, key: string) => { values[key] = value; } };
      },
    },
    NSNumber: { numberWithInt: Number, numberWithBool: Boolean },
    NSURL: { fileURLWithPath: (file: string) => file },
    CGDisplayCreateUUIDFromDisplayID: (id: number) => text(id === 9 ? null : `uuid-${id}`),
    CFUUIDCreateString: (_: null, uuid: unknown) => uuid,
  };
  const ObjC = { import: () => undefined, bindFunction: () => undefined, unwrap: (box: { value: unknown }) => box.value };
  return runInNewContext(`${source}\nrun(args)`, { $, ObjC, Ref: () => ({}), args }) as string | undefined;
}

const system = (screens: Screen[]) => {
  const run: Run = async (_file, args) => runScript(args[3] ?? '', screens, args.slice(4)) ?? '';
  return mac.macos(run, 27);
};
const file = (name: string) => ({ kind: 'file', file: name }) as const;

describe('wallpapers of several displays', () => {
  it('pairs backing pixels with persistent IDs independently of screen order', async () => {
    const wide = { width: 3440, height: 1440 };
    const retina = { width: 3024, height: 1964 };
    const result = await system([{ id: 2, file: null, size: wide }, { id: 1, file: '/photo.png', size: retina }]).getWallpaper();
    expect(result.sizes).toEqual(new Map([['uuid-1', retina], ['uuid-2', wide]]));
  });

  it('restores scaling, clipping and calibrated fill per display after reordering', async () => {
    const fit = { scaling: 0, clipping: false, fill: [0, 0.25, 0.8, 1] };
    const centre = { scaling: 2, clipping: false };
    const screens: Screen[] = [{ id: 1, file: '/same.png', settings: fit }, { id: 2, file: '/same.png', settings: centre }];
    const desktop = system(screens);
    const original = await desktop.getWallpaper();
    screens.reverse();
    await desktop.setWallpaper({ pictures: [file('/drawn.png')], options: {}, exact: true });
    expect(screens.map((s) => s.settings)).toEqual(Array(2).fill({ scaling: 3, clipping: true }));
    await desktop.setWallpaper(original);
    expect(screens.map((s) => s.settings)).toEqual([centre, fit]);
  });

  it('preserves a fill colour when AppKit leaves the fit at its defaults', async () => {
    const settings = { fill: [0.2, 0.3, 0.4, 1] };
    const screens: Screen[] = [{ id: 1, file: '/photo.png', settings }];
    const desktop = system(screens);
    const original = await desktop.getWallpaper();
    await desktop.setWallpaper(original);
    expect(screens[0]?.settings).toEqual(settings);
  });

  it('leaves a manual display alone and fills by default for old records', async () => {
    const manual = { scaling: 1, clipping: false, fill: [1, 0, 0, 1] };
    const screens: Screen[] = [{ id: 1, file: '/mine.png', settings: manual }, { id: 2, file: '/look.png' }];
    await system(screens).setWallpaper({ pictures: [file('/old.png')], screens: ['uuid-2'], options: {}, exact: true });
    expect(screens.map((s) => s.settings)).toEqual([manual, { scaling: 3, clipping: true }]);
  });

  it('says which display each picture belongs to', async () => {
    const found = await system([{ id: 2, file: '/b.png' }, { id: 1, file: '/a.png' }, { id: 9, file: null }]).getWallpaper();
    expect(found).toEqual({ pictures: [file('/b.png'), file('/a.png'), { kind: 'unknown' }], screens: ['uuid-2', 'uuid-1', 'display-9'], options: {}, exact: false });
  });

  it('says that no display is connected, rather than that displays have no names', async () => {
    expect(await system([]).getWallpaper()).toEqual({ pictures: [], screens: [], options: {}, exact: false });
  });

  it('paints only the displays that are named, whatever their order', async () => {
    const screens = [{ id: 3, file: '/other.png' }, { id: 2, file: '/x.png' }, { id: 1, file: '/x.png' }];
    const wallpaper: Wallpaper = { pictures: [file('/a.png'), file('/b.png'), file('/gone.png')], screens: ['uuid-1', 'uuid-2', 'uuid-7'], options: {}, exact: true };
    await system(screens).setWallpaper(wallpaper);
    expect(screens.map((screen) => screen.file)).toEqual(['/other.png', '/b.png', '/a.png']);
  });

  it('fills every display when none is named', async () => {
    const screens = [{ id: 1, file: '/x.png' }, { id: 2, file: '/y.png' }];
    await system(screens).setWallpaper({ pictures: [file('/a.png')], options: {}, exact: true });
    expect(screens.map((screen) => screen.file)).toEqual(['/a.png', '/a.png']);
  });
});
