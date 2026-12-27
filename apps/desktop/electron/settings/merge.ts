import { SOUND_EVENTS, WIDGET_IDS, cueSchema, settingsSchema, widgetSchema, type Result, type Settings } from '@deskmood/core';
import { z } from 'zod';
import { fail, ok } from '../result';

/** Only the keys are checked here. Values are checked by settingsSchema after merging, which avoids filling in defaults. */
const only = (keys: readonly string[]) => z.strictObject(Object.fromEntries(keys.map((key) => [key, z.unknown().optional()])));
const each = <S extends z.ZodType>(keys: readonly string[], item: S) =>
  z.strictObject(Object.fromEntries(keys.map((key) => [key, item.optional()])));

const NOT_PATCHABLE = ['version', 'activeLookId', 'picture'];
const NESTED = ['widgets', 'sounds', 'apply'];
const flatKeys = Object.keys(settingsSchema.shape).filter((key) => !NOT_PATCHABLE.includes(key) && !NESTED.includes(key));

export const patchSchema = only(flatKeys).extend({
  apply: only(['wallpaper', 'systemAppearance']).optional(),
  widgets: each(WIDGET_IDS, only(Object.keys(widgetSchema.shape))).optional(),
  sounds: only(['enabled', 'volume'])
    .extend({ cues: each(SOUND_EVENTS, only(Object.keys(cueSchema.shape))).optional() })
    .optional(),
});

type Tree = { [key: string]: unknown };
const isTree = (value: unknown): value is Tree => typeof value === 'object' && value !== null && !Array.isArray(value);

function merge(base: Tree, patch: Tree): Tree {
  const result = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const before = base[key];
    result[key] = isTree(before) && isTree(value) ? merge(before, value) : value;
  }
  return result;
}

export const explain = (error: z.ZodError): string => {
  const issue = error.issues[0];
  if (!issue) return 'The value is not valid.';
  const where = issue.path.join('.');
  return where ? `${where}: ${issue.message}` : issue.message;
};

/** Merges a patch from the interface and checks the outcome. The current settings are never modified. */
export function mergeSettings(current: Settings, patch: unknown): Result<Settings> {
  const shape = patchSchema.safeParse(patch);
  if (!shape.success) return fail(`That change was not understood. ${explain(shape.error)}`);
  const merged = settingsSchema.safeParse(merge(current, shape.data));
  return merged.success ? ok(merged.data) : fail(`That change was not saved. ${explain(merged.error)}`);
}
