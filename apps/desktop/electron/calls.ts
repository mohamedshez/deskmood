import { WALLPAPER_SIZES, GALLERY, WIDGET_IDS, widgetIdSchema, type DeskmoodApi, type WidgetId } from '@deskmood/core';
import { z } from 'zod';
import { attempt, fail } from './result';
import { explain } from './settings/merge';

type Subscriptions = 'onState' | 'onSnapshot' | 'onRenderRequest' | 'onSound' | 'finishRender';
export type Method = Exclude<keyof DeskmoodApi, Subscriptions>;
export type Calls = Pick<DeskmoodApi, Method>;
export type Role = 'control' | WidgetId;

const nothing = z.tuple([]);
const id = z.string().min(1).max(64);

/** What each method accepts. A method missing here cannot be called. */
const ARGUMENTS = {
  getState: nothing,
  updateSettings: z.tuple([z.record(z.string(), z.unknown())]),
  applyLook: z.tuple([id]),
  choosePicture: nothing,
  saveWallpaper: z.tuple([z.enum(GALLERY.map((item) => item.id)).nullable(), z.enum(WALLPAPER_SIZES.map((item) => item.id))]),
  applyGalleryPhoto: z.tuple([z.enum(GALLERY.map((photo) => photo.id))]),
  clearPicture: nothing,
  dismissSettingsWarning: nothing,
  restoreOriginal: nothing,
  setArranging: z.tuple([z.boolean()]),
  resetWidgetPosition: z.tuple([widgetIdSchema]),
  startTimer: z.tuple([z.number().min(1 / 60).max(24 * 60)]),
  stopTimer: nothing,
  listApps: nothing,
  saveBackup: nothing,
  readBackup: nothing,
  restoreBackup: z.tuple([id]),
  getReport: nothing,
  saveReport: nothing,
  checkForUpdate: nothing,
  downloadUpdate: nothing,
  openDataFolder: nothing,
  openLink: z.tuple([z.enum(['site', 'repo', 'releases', 'issues'])]),
  quit: nothing,
} satisfies Record<Method, z.ZodType<unknown[]>>;

const timerCalls = { startTimer: ARGUMENTS.startTimer, stopTimer: nothing };
const noteCalls = { updateSettings: z.tuple([z.strictObject({ note: z.string() })]) };

/** A widget can read, and change only what it shows. */
const allowed: Record<Role, Partial<Record<Method, z.ZodType<unknown[]>>>> = {
  control: ARGUMENTS,
  clock: { getState: nothing },
  system: { getState: nothing },
  hud: { getState: nothing },
  timer: { getState: nothing, ...timerCalls },
  note: { getState: nothing, ...noteCalls },
};

export const isRole = (value: string): value is Role => value === 'control' || (WIDGET_IDS as readonly string[]).includes(value);

/** Checks a request from a window, then runs it. Everything except getState and quit answers with a Result. */
export async function answer(calls: Calls, role: Role, method: unknown, args: readonly unknown[]): Promise<unknown> {
  const accepted = typeof method === 'string' && Object.hasOwn(allowed[role], method) ? allowed[role][method as Method] : undefined;
  if (!accepted) return fail('This window may not do that.');
  const checked = accepted.safeParse(args);
  if (!checked.success) return fail(`That request was not understood. ${explain(checked.error)}`);
  const run = calls[method as Method] as (...values: unknown[]) => Promise<never>;
  if (method === 'getState' || method === 'quit') return run();
  return attempt(() => run(...checked.data));
}
