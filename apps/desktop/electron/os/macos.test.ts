import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import * as mac from './macos';
import type { Run } from './run';
import type { Wallpaper } from './types';

type Screen = { id: number; file: string | null };

const text = (value: string | null) => ({ isNil: () => value === null, value });

/** Runs a script against displays that exist only here. Display 9 has no lasting identifier. */
function runScript(source: string, screens: Screen[], args: string[] = []): string | undefined {
  const $ = {
    NSScreen: {
      screens: {
        count: screens.length,
        objectAtIndex: (index: number) => ({ screen: screens[index], deviceDescription: { objectForKey: () => ({ value: screens[index]?.id }) } }),
      },
    },
    NSWorkspace: {
      sharedWorkspace: {
        desktopImageURLForScreen: ({ screen }: { screen: Screen }) => ({ isNil: () => screen.file === null, path: text(screen.file) }),
        setDesktopImageURLForScreenOptionsError: (file: string, { screen }: { screen: Screen }) => {
          screen.file = file;
          return true;
        },
      },
    },
    NSMutableDictionary: { dictionary: { setObjectForKey: () => undefined } },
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
