import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { linux, matchingTheme, quote, unquote } from './linux';
import * as mac from './macos';
import type { Run, RunOptions } from './run';
import { picture } from './types';
import * as win from './windows';

type Command = { file: string; args: readonly string[]; options: RunOptions | undefined };

/** Notes each command and answers with the text given for it. */
function fakeRun(answer: (command: Command) => string = () => '') {
  const commands: Command[] = [];
  const run: Run = async (file, args, options) => {
    const command = { file, args, options };
    commands.push(command);
    return answer(command);
  };
  return { run, commands };
}

describe('macOS', () => {
  const open = (answer: unknown, darwin = 27) => {
    const { run, commands } = fakeRun(() => JSON.stringify(answer));
    return { system: mac.macos(run, darwin), commands };
  };

  it('passes picture paths as an argument and never inside the script', async () => {
    const { system, commands } = open(null);
    const file = '/Users/me/it\'s "one"; $(x).png';
    await system.setWallpaper(picture(file));
    expect(commands).toEqual([
      { file: '/usr/bin/osascript', args: ['-l', 'JavaScript', '-e', mac.SET_WALLPAPER, JSON.stringify([file])], options: { changes: true } },
    ]);
  });

  it('does nothing when no picture is known', async () => {
    const { system, commands } = open(null);
    await system.setWallpaper({ pictures: [{ kind: 'unknown' }], options: {}, exact: false });
    expect(commands).toEqual([]);
  });

  it('knows that the placeholder stands for a wallpaper it cannot put back', async () => {
    expect((await open([mac.PLACEHOLDER]).system.getWallpaper()).exact).toBe(false);
    expect((await open([mac.PLACEHOLDER], 22).system.getWallpaper()).exact).toBe(true);
    expect((await open(['/a.png', null]).system.getWallpaper()).exact).toBe(false);
    expect(await open(['/a.png']).system.getWallpaper()).toEqual(picture('/a.png'));
  });

  it('reads and sets light and dark mode', async () => {
    expect(await open({ dark: true, auto: true }).system.getAppearance()).toEqual({ mode: 'dark', options: { auto: '1' } });
    const { system, commands } = open(null);
    await system.setAppearance({ mode: 'dark', options: {} });
    expect(commands[0]?.args.slice(-2)).toEqual([mac.SET_APPEARANCE, 'dark']);
    expect(commands[0]?.options?.changes).toBe(true);
  });

  it('says where to give permission when macOS refuses', async () => {
    const system = mac.macos(async () => Promise.reject(new Error('execution error: Not authorised to send Apple events (-1743)')), 27);
    await expect(system.setAppearance({ mode: 'dark', options: {} })).rejects.toThrow(/Privacy & Security, Automation/);
  });
});

describe('Windows', () => {
  const found = { file: 'C:\\a.jpg', style: '10', tile: '0', kind: 0, apps: 1, system: 0 };
  const open = (answer: object = found) => {
    const { run, commands } = fakeRun(() => JSON.stringify(answer));
    return { system: win.windows(run, 'C:\\Windows'), commands };
  };

  it('passes the picture through the environment, to PowerShell by its full path', async () => {
    const { system, commands } = open();
    const file = "C:\\Users\\me\\it's $(x) `y`.png";
    await system.setWallpaper(picture(file));
    expect(commands).toEqual([
      {
        file: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
        args: ['-NoProfile', '-NonInteractive', '-Command', win.SET_WALLPAPER],
        options: { env: { DESKMOOD_PICTURE: file, DESKMOOD_STYLE: '10', DESKMOOD_TILE: '0' }, changes: true, timeoutMs: 20_000 },
      },
    ]);
  });

  it('puts back how a picture was fitted', async () => {
    const { system, commands } = open({ ...found, style: 6, tile: 1 });
    await system.setWallpaper(await system.getWallpaper());
    expect(commands[1]?.options?.env).toEqual({ DESKMOOD_PICTURE: 'C:\\a.jpg', DESKMOOD_STYLE: '6', DESKMOOD_TILE: '1' });
  });

  it('tells a picture, a plain colour and a slideshow apart', async () => {
    expect(await open().system.getWallpaper()).toMatchObject({ pictures: [{ kind: 'file', file: 'C:\\a.jpg' }], exact: true });
    expect(await open({ ...found, kind: 1 }).system.getWallpaper()).toMatchObject({ pictures: [{ kind: 'colour' }], exact: true });
    expect(await open({ ...found, file: '' }).system.getWallpaper()).toMatchObject({ pictures: [{ kind: 'colour' }], exact: true });
    expect(await open({ ...found, kind: 2 }).system.getWallpaper()).toMatchObject({ exact: false });
    expect(await open({ ...found, kind: null }).system.getWallpaper()).toMatchObject({ exact: true });
  });

  it('puts app and taskbar modes back separately', async () => {
    const { system, commands } = open({ ...found, apps: 0, system: 1 });
    const before = await system.getAppearance();
    expect(before.mode).toBe('dark');
    await system.setAppearance(before);
    await system.setAppearance({ mode: 'light', options: {} });
    expect(commands.slice(1).map((command) => command.options?.env)).toEqual([
      { DESKMOOD_APPS: '0', DESKMOOD_SYSTEM: '1' },
      { DESKMOOD_APPS: '1', DESKMOOD_SYSTEM: '1' },
    ]);
  });

  it('lists programs without system services', () => {
    const csv = '"System","4","Services","0","144 K"\r\n"Code.exe","10","Console","1","90,000 K"\r\n"Code.exe","11","Console","1","9 K"\r\nINFO: x\r\n';
    expect(win.parseTasklist(csv)).toEqual(['Code.exe']);
  });

  describe('program names', () => {
    const line = (name: string) => `"${name}","10","Console","1","9 K"\r\n`;
    const names = async (tasklist: string, powershell: () => string) => {
      const { run, commands } = fakeRun(({ file }) => (file.endsWith('tasklist.exe') ? tasklist : powershell()));
      return { apps: await win.windows(run, 'C:\\Windows').runningApps(), commands };
    };

    it.each(['B\uFFFDcher.exe', '????.exe'])('asks PowerShell when tasklist could not write a name: %s', async (damaged) => {
      const { apps, commands } = await names(line('Code.exe') + line(damaged), () => 'Code.exe\r\nBücher.exe\r\nBücher.exe\r\n');
      expect(apps).toEqual(['Bücher.exe', 'Code.exe']);
      expect(commands[1]?.args.at(-1)).toBe(win.READ_PROGRAMS);
      expect(commands[1]?.options?.changes).toBeFalsy();
    });

    it('asks again only when the programs with such names change', async () => {
      let tasklist = line('B\uFFFDcher.exe');
      const { run, commands } = fakeRun(({ file }) => (file.endsWith('tasklist.exe') ? tasklist : 'Bücher.exe\r\n'));
      const system = win.windows(run, 'C:\\Windows');
      const asked = () => commands.filter(({ file }) => file.endsWith('powershell.exe')).length;
      await system.runningApps();
      tasklist += line('Code.exe');
      expect(await system.runningApps()).toEqual(['Bücher.exe', 'Code.exe']);
      expect(asked()).toBe(1);
      tasklist += line('S\uFFFDmtliche.exe');
      await system.runningApps();
      expect(asked()).toBe(2);
    });

    it('starts no PowerShell for plain names, because this runs every few seconds', async () => {
      const { apps, commands } = await names(line('Code.exe'), () => '');
      expect(apps).toEqual(['Code.exe']);
      expect(commands).toHaveLength(1);
    });

    it('keeps the plain names when PowerShell is blocked', async () => {
      const blocked = () => {
        throw new Error('blocked');
      };
      expect((await names(line('Code.exe') + line('B\uFFFDcher.exe'), blocked)).apps).toContain('Code.exe');
    });
  });

  it.each([
    ['wallpaper', win.SET_WALLPAPER],
    ['appearance', win.SET_APPEARANCE],
  ])('ends a failed %s change with the reason on one line, not with an error record', (_, script) => {
    const [work = '', failed = ''] = script.split('} catch {');
    expect(work.trimStart()).toMatch(/^try \{\s+\$ErrorActionPreference = 'Stop'/);
    expect(failed).toContain('[Console]::OutputEncoding = [Text.Encoding]::UTF8');
    expect(failed).toContain("[Console]::Error.WriteLine(($_.Exception.Message -replace '\\s+', ' '))");
    expect(failed).toMatch(/exit 1\s+\}\s*$/);
  });
});

describe('Ubuntu', () => {
  const BACKGROUND = 'org.gnome.desktop.background';
  const INTERFACE = 'org.gnome.desktop.interface';
  const open = (values: Record<string, string>, desktop = 'ubuntu:GNOME') => {
    const { run, commands } = fakeRun(({ args }) => {
      if (args[0] === 'set') return '';
      const value = values[args[2] ?? ''];
      if (value === undefined) throw new Error('No such key');
      return `${value}\n`;
    });
    const changes = () => commands.filter(({ args }) => args[0] === 'set').map(({ args }) => args.slice(1));
    return { system: linux(run, desktop), commands, changes };
  };

  it('quotes and reads values the way gsettings writes them', () => {
    for (const value of ['plain', "it's", 'back\\slash', '']) expect(unquote(quote(value))).toBe(value);
    expect(unquote('"it\'s"')).toBe("it's");
    expect(quote("a'b")).toBe("'a\\'b'");
  });

  it('sets the light and the dark picture as file addresses', async () => {
    const { system, commands, changes } = open({});
    const file = "/home/me/it's 100% #1.png";
    await system.setWallpaper(picture(file));
    const address = quote(pathToFileURL(file, { windows: false }).href);
    expect(changes()).toEqual([
      [BACKGROUND, 'picture-uri', address],
      [BACKGROUND, 'picture-uri-dark', address],
      [BACKGROUND, 'picture-options', "'zoom'"],
    ]);
    expect(commands.every((command) => command.file === 'gsettings' && command.options?.changes)).toBe(true);
  });

  it('reads two pictures and puts both back with their fit', async () => {
    const { system, changes } = open({ 'picture-uri': "'file:///a%20b.png'", 'picture-uri-dark': "'file:///dark.png'", 'picture-options': "'scaled'" });
    const before = await system.getWallpaper();
    expect(before.pictures).toEqual([{ kind: 'file', file: '/a b.png' }, { kind: 'file', file: '/dark.png' }]);
    await system.setWallpaper(before);
    expect(changes().map((change) => change[2])).toEqual(["'file:///a%20b.png'", "'file:///dark.png'", "'scaled'"]);
  });

  it('puts a plain colour back', async () => {
    const { system, changes } = open({ 'picture-uri': "''", 'picture-uri-dark': "''", 'picture-options': "'none'" });
    const before = await system.getWallpaper();
    expect(before).toMatchObject({ pictures: [{ kind: 'colour' }], exact: true });
    await system.setWallpaper(before);
    expect(changes().map((change) => change[2])).toEqual(["''", "''", "'none'"]);
  });

  it('works without the dark picture setting of newer versions', async () => {
    const { system } = open({ 'picture-uri': "'file:///a.png'", 'picture-options': "'zoom'" });
    expect((await system.getWallpaper()).pictures).toEqual([{ kind: 'file', file: '/a.png' }, { kind: 'file', file: '/a.png' }]);
  });

  it('changes the matching theme too, and puts the exact values back', async () => {
    const { system, changes } = open({ 'color-scheme': "'default'", 'gtk-theme': "'Yaru-blue'" });
    const before = await system.getAppearance();
    await system.setAppearance({ mode: 'dark', options: {} });
    await system.setAppearance(before);
    expect(changes()).toEqual([
      [INTERFACE, 'color-scheme', "'prefer-dark'"],
      [INTERFACE, 'gtk-theme', "'Yaru-blue-dark'"],
      [INTERFACE, 'color-scheme', "'default'"],
      [INTERFACE, 'gtk-theme', "'Yaru-blue'"],
    ]);
    expect(matchingTheme('Yaru-dark', 'light')).toBe('Yaru');
    expect(matchingTheme('Nordic', 'dark')).toBe('Nordic');
  });

  it('says so on another desktop or without the settings tool', async () => {
    const other = await open({ 'picture-uri': "''" }, 'KDE').system.limits();
    expect(other.wallpaper).toMatchObject({ state: 'unavailable', detail: expect.stringContaining('KDE') });
    expect((await open({}).system.limits()).appearance.state).toBe('unavailable');
    expect((await open({ 'picture-uri': "''", 'color-scheme': "'default'" }).system.limits()).wallpaper.state).toBe('ready');
  });
});
