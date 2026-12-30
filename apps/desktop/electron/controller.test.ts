import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { BUILT_IN_LOOKS, type Facts, type Look, type Rule } from '@deskmood/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Controller } from './controller';
import { LoginItem } from './login';
import { FakeScreens } from './look/fake-screens';
import { picture } from './os/types';
import { tempFolder } from './testing/folder';
import { FakeSystem, pngOf } from './testing/system';

const outside = vi.hoisted(() => ({
  facts: null as ((facts: Facts) => void) | null,
  screens: new Map<string, () => void>(),
  size: { width: 100, height: 50 },
  confirm: vi.fn(async () => ({ response: 0 })),
  chosen: [] as string[],
}));

vi.mock('electron', () => ({
  app: { getVersion: () => '1.0.0', getPath: () => '', isPackaged: false, runningUnderARM64Translation: false, quit: () => undefined },
  nativeImage: { createFromPath: () => ({ getSize: () => outside.size }) },
  dialog: { showMessageBox: outside.confirm, showOpenDialog: async () => ({ filePaths: outside.chosen }) },
  nativeTheme: {},
  powerMonitor: { isOnBatteryPower: () => false, getSystemIdleTime: () => 0 },
  screen: { on: (event: string, listener: () => void) => outside.screens.set(event, listener) },
}));
vi.mock('./windows/control', () => ({
  ControlWindow: class {
    quitting = false;
    visible = false;
    window = { webContents: { send: () => undefined } };
    load() {}
  },
}));
vi.mock('./windows/widgets', () => ({
  Widgets: class {
    all = [];
    sync() {}
    isOpen() {
      return false;
    }
    finishMoves() {}
  },
}));
vi.mock('./monitor/watch', () => ({
  Watch: class {
    constructor(_: unknown, { facts }: { facts: (facts: Facts) => void }) {
      outside.facts = facts;
    }
    start = async () => undefined;
    recheck = async () => undefined;
    stop() {}
  },
}));
vi.mock('./look/renderer', () => ({
  Renderer: class {
    ready = new Promise(() => undefined);
    render = async () => pngOf(100, 50);
  },
}));
vi.mock('./screens', () => ({ screenLayout: () => ({ key: 'test', separate: false }), largestScreen: () => ({ width: 100, height: 50 }) }));
vi.mock('./outside', () => ({ outsideCalls: () => ({}) }));

const first = BUILT_IN_LOOKS[0] as Look;
const second = BUILT_IN_LOOKS[1] as Look;

async function start(folder: string, system: FakeSystem) {
  const controller = new Controller({
    folder,
    osName: 'Test',
    system,
    limits: await system.limits(),
    dryRun: null,
    login: new LoginItem(null),
    register: () => undefined,
    stateChanged: () => undefined,
  });
  controller.start();
  return controller;
}

function withPicture(name: string) {
  const folder = tempFolder();
  const file = path.join(folder, name);
  writeFileSync(file, name);
  return { folder, file };
}

const dark = BUILT_IN_LOOKS.find((look) => look.mode === 'dark') as Look;

const useBattery = (onBattery: boolean) => outside.facts?.({ now: new Date(), apps: null, onBattery, cpuPercent: null, idleMinutes: null });
const ruleWith = (lookId: string): Rule => ({
  id: 'r1',
  name: 'On battery',
  enabled: true,
  match: 'all',
  when: [{ type: 'on-battery' }],
  then: { lookId, hideWidgets: false, muteSounds: false, pauseEffects: false },
});
const soon = (check: () => void) => vi.waitFor(check, { timeout: 4000 });

beforeEach(() => {
  outside.screens.clear();
  outside.chosen = [];
  outside.size = { width: 100, height: 50 };
});

describe('Controller', () => {
  it('rejects an unreadable JPEG before offering to apply it', async () => {
    const { folder, file } = withPicture('broken.jpg');
    const system = new FakeSystem(picture('before.jpg'));
    const controller = await start(folder, system);
    outside.size = { width: 0, height: 0 };
    outside.chosen = [file];
    outside.confirm.mockClear();
    expect(await controller.calls.choosePicture()).toMatchObject({ ok: false });
    expect(outside.confirm).not.toHaveBeenCalled();
    expect(system.wallpapersSet).toHaveLength(0);
    expect(controller.settings.picture).toBeNull();
    controller.prepareToQuit();
  });

  it('keeps the active rule after a refused restore and returns to the custom picture when the rule ends', async () => {
    const { folder, file } = withPicture('before.jpg');
    const mine = path.join(folder, 'mine.jpg');
    writeFileSync(mine, 'mine');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [mine];
    await controller.calls.choosePicture();
    await controller.calls.updateSettings({ rules: [ruleWith(first.id)] });
    useBattery(true);
    await soon(() => expect(system.wallpapersSet).toHaveLength(2));
    vi.spyOn(system, 'setWallpaper').mockRejectedValueOnce(new Error('Not allowed'));
    expect(await controller.calls.restoreOriginal()).toMatchObject({ ok: false });
    expect(controller.state.currentLook?.id).toBe(first.id);
    useBattery(false);
    await soon(() => expect(system.wallpaper).toEqual(picture(mine)));
    controller.prepareToQuit();
  });

  it.each(['clearPicture', 'restoreOriginal'] as const)('keeps the picture after a refused %s and lets the user retry', async (action) => {
    const { folder, file } = withPicture('before.jpg');
    const mine = path.join(folder, 'mine.jpg');
    writeFileSync(mine, 'mine');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [mine];
    expect(await controller.calls.choosePicture()).toEqual({ ok: true, value: true });
    vi.spyOn(system, 'setWallpaper').mockRejectedValueOnce(new Error('Not allowed'));
    expect(await controller.calls[action]()).toEqual({ ok: false, error: 'Not allowed' });
    expect(controller.settings.picture).toBe(mine);
    expect(system.wallpaper).toEqual(picture(mine));
    expect(await controller.calls[action]()).toMatchObject({ ok: true });
    expect(system.wallpaper.pictures).toEqual(picture(file).pictures);
    expect(controller.settings.picture).toBeNull();
    controller.prepareToQuit();
  });

  it('returns to the painted look on explicit request with automatic wallpaper changes disabled', async () => {
    const { folder, file } = withPicture('before.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    await controller.calls.updateSettings({ apply: { wallpaper: false, systemAppearance: false } });
    await controller.calls.applyLook(first.id);
    outside.chosen = [file];
    await controller.calls.choosePicture();
    expect(await controller.calls.clearPicture()).toMatchObject({ ok: true });
    expect(system.wallpapersSet).toHaveLength(2);
    expect(system.wallpaper).not.toEqual(picture(file));
    expect(controller.settings.apply.wallpaper).toBe(false);
    controller.prepareToQuit();
  });

  it('no longer says that the look of a rule is in use once the original was put back', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    const then = { lookId: second.id, hideWidgets: false, muteSounds: false, pauseEffects: false };
    const rule: Rule = { id: 'r1', name: 'On battery', enabled: true, match: 'all', when: [{ type: 'on-battery' }], then };
    await controller.calls.updateSettings({ rules: [rule] });
    outside.facts?.({ now: new Date(), apps: null, onBattery: true, cpuPercent: null, idleMinutes: null });
    expect(controller.state.effects.lookId).toBe(second.id);
    await vi.waitFor(() => expect(system.wallpapersSet).toHaveLength(1), { timeout: 4000 });

    expect(await controller.calls.restoreOriginal()).toEqual({ ok: true, value: undefined });
    expect(controller.state.effects).toMatchObject({ lookId: null, activeRules: [{ id: 'r1', name: 'On battery' }] });
    expect(controller.state.currentLook).toBeNull();
    controller.prepareToQuit();
  });

  it('keeps the original across a restart until the rule ends and starts again', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    await controller.calls.updateSettings({ rules: [ruleWith(second.id)] });
    useBattery(true);
    await soon(() => expect(system.wallpapersSet).toHaveLength(1));
    expect(await controller.calls.restoreOriginal()).toMatchObject({ ok: true });
    controller.prepareToQuit();

    const restarted = await start(folder, system);
    useBattery(true);
    expect(restarted.state.effects.activeRules).toHaveLength(1);
    expect(restarted.state.currentLook).toBeNull();
    expect(system.wallpapersSet).toHaveLength(2);
    useBattery(false);
    useBattery(true);
    expect(restarted.state.currentLook?.id).toBe(second.id);
    await soon(() => expect(system.wallpapersSet).toHaveLength(3));
    restarted.prepareToQuit();
  });

  it('still shows the look of a rule that began while a look of the user failed', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    const then = { lookId: second.id, hideWidgets: false, muteSounds: false, pauseEffects: false };
    await controller.calls.updateSettings({ rules: [{ id: 'r1', name: 'On battery', enabled: true, match: 'all', when: [{ type: 'on-battery' }], then }] });
    const allowed = system.setWallpaper.bind(system);
    system.setWallpaper = async () => {
      system.setWallpaper = allowed;
      outside.facts?.({ now: new Date(), apps: null, onBattery: true, cpuPercent: null, idleMinutes: null });
      throw new Error('Not allowed');
    };
    expect(await controller.calls.applyLook(first.id)).toEqual({ ok: false, error: 'Not allowed' });
    expect(controller.state.currentLook?.id).toBe(second.id);
    await vi.waitFor(() => expect(system.wallpapersSet).toHaveLength(1), { timeout: 4000 });
    controller.prepareToQuit();
  });

  it('leaves the desktop as it is when the settings were lost', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const before = await start(folder, system);
    await before.calls.applyLook(first.id);
    before.prepareToQuit();
    writeFileSync(path.join(folder, 'settings.json'), 'damaged');

    const controller = await start(folder, system);
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(controller.state.problem).toMatch(/was damaged/);
    expect(system.wallpapersSet).toHaveLength(1);
    expect(controller.state.original).not.toBeNull();
    expect(await controller.calls.restoreOriginal()).toEqual({ ok: true, value: undefined });
    expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file }]);
    controller.prepareToQuit();
  });

  it('paints a newly connected screen without repainting a manual choice on the first one', async () => {
    const { folder, file } = withPicture('a.jpg');
    const system = new FakeScreens({ A: file });
    const controller = await start(folder, system);
    await controller.calls.applyLook(first.id);
    system.shows.set('A', '/manual.jpg');
    const c = path.join(folder, 'c.jpg');
    writeFileSync(c, 'c');
    system.shows.set('C', c);
    system.connected = ['C', 'A'];
    outside.screens.get('display-added')?.();
    await soon(() => expect(system.wallpapersSet).toHaveLength(2));
    expect(system.shows.get('C')).toContain(path.join(folder, 'wallpapers'));
    expect(system.shows.get('A')).toBe('/manual.jpg');
    await controller.calls.restoreOriginal();
    expect(Object.fromEntries(system.shows)).toEqual({ A: '/manual.jpg', C: c });
    controller.prepareToQuit();
  });

  it('paints a new display, also when its size is reported right after it was connected', async () => {
    const { folder, file } = withPicture('a.jpg');
    const system = new FakeScreens({ A: file });
    const controller = await start(folder, system);
    await controller.calls.applyLook(first.id);
    system.shows.set('C', '/c.jpg');
    system.connected = ['A', 'C'];
    outside.screens.get('display-added')?.();
    outside.screens.get('display-metrics-changed')?.();
    await vi.waitFor(() => expect(system.shows.get('C')).toBe(system.shows.get('A')), { timeout: 4000 });
    controller.prepareToQuit();
  });

  it('puts the original back on a display that is connected again', async () => {
    const { folder, file } = withPicture('a.jpg');
    const b = path.join(folder, 'b.jpg');
    writeFileSync(b, 'b.jpg');
    const system = new FakeScreens({ A: file, B: b });
    const controller = await start(folder, system);
    expect(await controller.calls.applyLook(first.id)).toEqual({ ok: true, value: undefined });
    system.connected = ['A'];
    await controller.calls.restoreOriginal();
    expect(controller.state.problem).toMatch(/not connected/);
    expect(system.shows.get('B')).not.toBe(b);

    system.connected = ['A', 'B'];
    outside.screens.get('display-added')?.();
    await vi.waitFor(() => expect(system.shows.get('B')).toBe(b), { timeout: 4000 });
    await vi.waitFor(() => expect(controller.state.problem).toBeNull());
    controller.prepareToQuit();
  });

  it('allows cancelling a poor fit before saving or changing the wallpaper', async () => {
    const { folder, file } = withPicture('small.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [file];
    outside.size = { width: 20, height: 30 };
    outside.confirm.mockResolvedValueOnce({ response: 1 });
    expect(await controller.calls.choosePicture()).toEqual({ ok: true, value: false });
    expect(outside.confirm).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ detail: expect.stringContaining('100 × 50') }));
    expect(controller.settings.picture).toBeNull();
    expect(system.wallpapersSet).toHaveLength(0);
    expect(await controller.calls.choosePicture()).toEqual({ ok: true, value: true });
    expect(controller.settings.picture).toBe(file);
    controller.prepareToQuit();
  });

  it('paints a picture chosen during a rule once the rule ends, also when looks may not change the wallpaper', async () => {
    const { folder, file } = withPicture('before.jpg');
    const mine = path.join(folder, 'mine.jpg');
    writeFileSync(mine, 'mine');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    await controller.calls.updateSettings({ apply: { wallpaper: false, systemAppearance: true }, rules: [ruleWith(dark.id)] });
    useBattery(true);
    await soon(() => expect(system.appearance.mode).toBe('dark'));
    outside.chosen = [mine];
    expect(await controller.calls.choosePicture()).toEqual({ ok: true, value: true });
    expect(system.wallpapersSet).toEqual([]);

    useBattery(false);
    await soon(() => expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file: mine }]));
    controller.prepareToQuit();
  });

  it('takes the look of a rule off again when Wallpaper and mode were switched off meanwhile', async () => {
    const { folder, file } = withPicture('before.jpg');
    const mine = path.join(folder, 'mine.jpg');
    writeFileSync(mine, 'mine');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [mine];
    await controller.calls.choosePicture();
    await controller.calls.updateSettings({ apply: { systemAppearance: true }, rules: [ruleWith(dark.id)] });
    useBattery(true);
    await soon(() => expect(system.wallpapersSet).toHaveLength(2));
    await controller.calls.updateSettings({ apply: { wallpaper: false, systemAppearance: false } });

    useBattery(false);
    await soon(() => expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file: mine }]));
    await soon(() => expect(system.appearance.mode).toBe('light'));
    controller.prepareToQuit();
  });

  it('goes back to the earlier mode after a rule when only a picture is in use', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [file];
    await controller.calls.choosePicture();
    await controller.calls.updateSettings({ apply: { systemAppearance: true }, rules: [ruleWith(dark.id)] });
    useBattery(true);
    await soon(() => expect(system.appearance.mode).toBe('dark'));
    useBattery(false);
    await soon(() => expect(system.appearance.mode).toBe('light'));
    controller.prepareToQuit();
  });

  it('takes the look of a rule off after a restart, when the rule ended while the app was closed', async () => {
    const { folder, file } = withPicture('before.jpg');
    const mine = path.join(folder, 'mine.jpg');
    writeFileSync(mine, 'mine');
    const system = new FakeSystem(picture(file));
    const before = await start(folder, system);
    outside.chosen = [mine];
    await before.calls.choosePicture();
    await before.calls.updateSettings({ apply: { systemAppearance: true }, rules: [ruleWith(dark.id)] });
    useBattery(true);
    await soon(() => expect(system.wallpapersSet).toHaveLength(2));
    await before.calls.updateSettings({ apply: { wallpaper: false } });
    before.prepareToQuit();

    const controller = await start(folder, system);
    useBattery(false);
    await soon(() => expect(system.wallpaper.pictures).toEqual([{ kind: 'file', file: mine }]));
    controller.prepareToQuit();
  });

  it('leaves the wallpaper alone after a rule that did not change it', async () => {
    const { folder, file } = withPicture('mine.jpg');
    const system = new FakeSystem(picture(file));
    const controller = await start(folder, system);
    outside.chosen = [file];
    await controller.calls.choosePicture();
    await controller.calls.updateSettings({ apply: { wallpaper: false, systemAppearance: true }, rules: [ruleWith(dark.id)] });
    useBattery(true);
    await soon(() => expect(system.appearance.mode).toBe('dark'));
    useBattery(false);
    await soon(() => expect(system.appearance.mode).toBe('light'));
    expect(system.wallpapersSet).toHaveLength(1);
    controller.prepareToQuit();
  });
});
