import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { BUILT_IN_LOOKS, WIDGET_IDS, type Look, type Result } from '@deskmood/core';
import type { Bridge } from './bridge';
import type { Controller } from './controller';
import { isInside } from './files';
import { pngSize } from './look/drawings';
import { bounded, resolution } from './look/layout';
import { coresInWords, hardwareInWords } from './monitor/hardware/summary';
import type { DesktopSystem, Wallpaper } from './os/types';
import { platform } from './os';
import { messageOf } from './result';

const LIMIT_MS = 55_000;
const SIZE = { width: 1280, height: 800 };
const FLAG = '--self-test=';

type Check = { name: string; ok: boolean; detail: string };
type Parts = { controller: Controller; bridge: Bridge; system: DesktopSystem; changesAllowed: boolean };

export const selfTestFile = (args: readonly string[]): string | null =>
  args.find((arg) => arg.startsWith(FLAG))?.slice(FLAG.length) || null;

/** Writes the report and returns the exit code. */
export function writeSelfTest(file: string, version: string, checks: Check[]): 0 | 1 {
  const ok = checks.length > 0 && checks.every((check) => check.ok);
  writeFileSync(file, `${JSON.stringify({ ok, version, platform, checks }, null, 2)}\n`);
  return ok ? 0 : 1;
}

/** Slow machines need several seconds to answer. The time it took is part of the report. */
const WALLPAPER_WAIT_MS = 15_000;
const HARDWARE_WAIT_MS = 25_000;

async function until(condition: () => boolean | Promise<boolean>, ms: number, problem: string): Promise<void> {
  const end = Date.now() + ms;
  while (!(await condition())) {
    if (Date.now() > end) throw new Error(problem);
    await wait(100);
  }
}

function must<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const files = ({ pictures }: Wallpaper) => pictures.map((p) => (p.kind === 'file' ? p.file : p.kind));
/** Pair each picture with its monitor so a reordered list cannot hide a swap. */
const wallpaperKey = (wallpaper: Wallpaper) =>
  JSON.stringify(wallpaper.pictures.map((p, i) => [
    wallpaper.screens?.[i] ?? String(i),
    p.kind === 'file' ? p.file : p.kind,
    p.kind === 'file' ? p.macFit : undefined,
  ]).sort());

const listed = (found: string[]) => found.join(', ') || 'no displays';

/** Waits until the system reports the wallpaper. Answers how long that took, or fails with what it reported instead. */
async function untilWallpaper(system: DesktopSystem, isRight: (found: Wallpaper) => boolean, problem: string): Promise<string> {
  const start = Date.now();
  let reads = 0;
  for (;;) {
    const wallpaper = await system.getWallpaper();
    const found = files(wallpaper);
    reads += 1;
    const ms = Date.now() - start;
    if (found.length > 0 && isRight(wallpaper)) return `after ${ms} ms`;
    if (ms > WALLPAPER_WAIT_MS) throw new Error(`${problem} After ${ms} ms and ${reads} reads it reports: ${listed(found)}.`);
    await wait(100);
  }
}

/** Tries the parts that matter on a real machine, and says what happened to each. */
export async function selfTest(parts: Parts): Promise<Check[]> {
  const checks: Check[] = [];
  const check = async (name: string, work: () => Promise<string>) => {
    if (late) return;
    try {
      const detail = await work();
      if (!late) checks.push({ name, ok: true, detail });
    } catch (error) {
      if (!late) checks.push({ name, ok: false, detail: messageOf(error) });
    }
  };
  let late = false;
  const all = runChecks(parts, check);
  const limit = wait(LIMIT_MS).then(() => {
    late = true;
    checks.push({ name: 'Time', ok: false, detail: `The self-test did not finish within ${LIMIT_MS / 1000} seconds.` });
  });
  await Promise.race([all, limit]);
  return checks;
}

type RunCheck = (name: string, work: () => Promise<string>) => Promise<void>;

async function runChecks({ controller, bridge, system, changesAllowed }: Parts, check: RunCheck): Promise<void> {
  await check('Interface', async () => {
    await until(() => bridge.isLoaded('control'), 15_000, 'The control window did not start.');
    return 'The control window asked for the state.';
  });

  for (const look of BUILT_IN_LOOKS) {
    await check(`Draw ${look.name}`, async () => {
      const png = await controller.renderer.render(look, SIZE);
      return `${SIZE.width}x${SIZE.height}, ${Math.round(png.byteLength / 1024)} KB`;
    });
  }

  // A virtual machine without a graphics card passes. A reader that gave nothing does not.
  await check('Hardware', async () => {
    const { problem, note, snapshot } = await controller.snapshots.checkHardware(HARDWARE_WAIT_MS);
    if (problem) throw new Error(problem);
    return [hardwareInWords(snapshot.cpu, snapshot.gpus), note].filter(Boolean).join(' ');
  });

  await check('System figures', async () => {
    const { cpu, memory, disks } = await controller.snapshots.read();
    if (!(memory.usedBytes > 0 && memory.usedBytes <= memory.totalBytes)) throw new Error('The memory figures make no sense.');
    return `${coresInWords(cpu)}, ${disks.length} disks`;
  });

  const { widgets } = controller.settings;
  for (const id of WIDGET_IDS) {
    await check(`Widget ${id}`, async () => {
      must(await controller.calls.updateSettings({ widgets: { [id]: { enabled: true } } }));
      await until(() => bridge.isLoaded(id), 10_000, 'The widget did not start.');
      must(await controller.calls.updateSettings({ widgets: { [id]: { enabled: false } } }));
      await until(() => !controller.widgets.isOpen(id), 3000, 'The widget did not close.');
      return 'Opened and closed.';
    });
  }
  await controller.calls.updateSettings({ widgets });

  if (changesAllowed) await tryRealChange(controller, system, check);
}

/** Changes the desktop of this machine for a moment. Only reached with DESKMOOD_ALLOW_DESKTOP_CHANGES=1. */
async function tryRealChange(controller: Controller, system: DesktopSystem, check: RunCheck): Promise<void> {
  // macOS would ask a person for permission to change light and dark mode, and nobody is there to answer.
  const withAppearance = platform !== 'macos';
  const original = await system.getWallpaper();
  const mode = withAppearance ? (await system.getAppearance()).mode : null;
  const look = BUILT_IN_LOOKS.find((candidate) => candidate.mode !== mode) as Look;
  const { apply } = controller.settings;

  await check('Apply a look', async () => {
    must(await controller.calls.updateSettings({ apply: { wallpaper: true, systemAppearance: withAppearance } }));
    must(await controller.calls.applyLook(look.id));
    const { folder } = controller.drawings;
    const isDrawn = (found: Wallpaper) => files(found).every((file, index) => {
      if (!isInside(folder, file)) return false;
      const expected = found.sizes?.get(found.screens?.[index] ?? '');
      if (!expected) return true;
      const actual = pngSize(readFileSync(file));
      return actual !== null && resolution(actual) === resolution(bounded(expected));
    });
    const took = await untilWallpaper(system, isDrawn, `It was ${listed(files(original))}. The system does not report the new wallpaper at the expected resolution.`);
    if (withAppearance && (await system.getAppearance()).mode !== look.mode) throw new Error(`The system did not change to ${look.mode} mode.`);
    const scope = original.screens ? `Per-monitor IDs: ${original.screens.length}.` : 'Shared wallpaper.';
    return `${scope} The system reports the drawn wallpaper${withAppearance ? ` and ${look.mode} mode` : ''}, ${took}.`;
  });

  await check('Restore the original', async () => {
    const known = controller.state.original?.canRestoreWallpaper ?? false;
    must(await controller.calls.restoreOriginal());
    if (withAppearance && (await system.getAppearance()).mode !== mode) throw new Error('Light or dark mode was not put back.');
    if (!known) return `This machine does not say what its wallpaper was (${listed(files(original))}), so only the call was checked.`;
    const wanted = wallpaperKey(original);
    const took = await untilWallpaper(system, (found) => wallpaperKey(found) === wanted, 'The wallpaper was not put back.');
    return `The system reports the wallpaper it had before, ${took}.`;
  });
  await controller.calls.updateSettings({ apply });
}
