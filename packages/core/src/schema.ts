import { z } from 'zod';

/** Settings are one JSON file. Every field has a default, so old files keep loading. */

export const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #F04E23');
export const PATTERNS = ['sash', 'hoops', 'chevron', 'pinstripe', 'split', 'roundel'] as const;
export const patternSchema = z.enum(PATTERNS);
export type Pattern = z.infer<typeof patternSchema>;

export const lookSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(40),
  mode: z.enum(['light', 'dark']),
  base: hex,
  stripes: z.array(hex).min(2).max(4),
  pattern: patternSchema,
  /** Shifts the composition: 0 to 1. */
  position: z.number().min(0).max(1).default(0.5),
  /** Width of the stripes: 0.5 to 2. */
  scale: z.number().min(0.5).max(2).default(1),
});
export type Look = z.infer<typeof lookSchema>;

export const WIDGET_IDS = ['clock', 'system', 'timer', 'note', 'hud'] as const;
export const widgetIdSchema = z.enum(WIDGET_IDS);
export type WidgetId = z.infer<typeof widgetIdSchema>;

export const widgetSchema = z.object({
  enabled: z.boolean().default(false),
  /** Screen position in device-independent pixels. null means "place it for me". */
  x: z.number().int().nullable().default(null),
  y: z.number().int().nullable().default(null),
  opacity: z.number().min(0.2).max(1).default(1),
  scale: z.number().min(0.75).max(2).default(1),
  /** When true the widget ignores the mouse, except while arranging. */
  clickThrough: z.boolean().default(true),
  onTop: z.boolean().default(false),
});
export type WidgetSettings = z.infer<typeof widgetSchema>;

export const SOUND_EVENTS = ['startup', 'look-changed', 'hourly', 'timer-done', 'battery-low', 'cpu-busy'] as const;
export const soundEventSchema = z.enum(SOUND_EVENTS);
export type SoundEvent = z.infer<typeof soundEventSchema>;
export const VOICES = ['chime', 'tick', 'horn', 'wood', 'bell', 'drop'] as const;
export const voiceSchema = z.enum(VOICES);
export type Voice = z.infer<typeof voiceSchema>;
export const cueSchema = z.object({
  enabled: z.boolean().default(false),
  voice: voiceSchema.default('chime'),
  volume: z.number().min(0).max(1).default(0.6),
});
export type Cue = z.infer<typeof cueSchema>;

export const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 22:30');
export const conditionSchema = z.discriminatedUnion('type', [
  /** `to` earlier than `from` means the range crosses midnight. Days: 0 is Sunday; empty means every day. */
  z.object({ type: z.literal('time'), from: clockTime, to: clockTime, days: z.array(z.number().int().min(0).max(6)).default([]) }),
  z.object({ type: z.literal('app-running'), name: z.string().trim().min(1).max(120) }),
  z.object({ type: z.literal('on-battery') }),
  z.object({ type: z.literal('cpu-above'), percent: z.number().min(1).max(100) }),
  z.object({ type: z.literal('idle'), minutes: z.number().min(1).max(240) }),
]);
export type Condition = z.infer<typeof conditionSchema>;

export const ruleSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(60),
  enabled: z.boolean().default(true),
  match: z.enum(['all', 'any']).default('all'),
  when: z.array(conditionSchema).min(1).max(6),
  then: z.object({
    lookId: z.string().nullable().default(null),
    hideWidgets: z.boolean().default(false),
    muteSounds: z.boolean().default(false),
    pauseEffects: z.boolean().default(false),
  }),
});
export type Rule = z.infer<typeof ruleSchema>;

const each = <K extends string, S extends z.ZodType>(keys: readonly K[], item: S) =>
  z.object(Object.fromEntries(keys.map((k) => [k, item.prefault({} as never)])) as unknown as Record<K, S>);

export const settingsSchema = z.object({
  version: z.literal(1).default(1),
  /** null until the user applies a look. */
  activeLookId: z.string().nullable().default(null),
  customLooks: z.array(lookSchema).max(60).default([]),
  favourites: z.array(z.string()).max(60).default([]),
  /** What "Apply" is allowed to change. */
  apply: z
    .object({ wallpaper: z.boolean().default(true), systemAppearance: z.boolean().default(false) })
    .prefault({}),
  /** A picture chosen by the user. When set it is used instead of the drawn wallpaper. */
  picture: z.string().nullable().default(null),
  /** "Pause everything": hides widgets, silences sounds, stops rules. */
  paused: z.boolean().default(false),
  widgets: each(WIDGET_IDS, widgetSchema).prefault({} as never),
  note: z.string().max(2000).default(''),
  clock24h: z.boolean().default(true),
  sounds: z
    .object({
      enabled: z.boolean().default(false),
      volume: z.number().min(0).max(1).default(0.6),
      cues: each(SOUND_EVENTS, cueSchema).prefault({} as never),
    })
    .prefault({}),
  rules: z.array(ruleSchema).max(50).default([]),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  launchAtLogin: z.boolean().default(false),
  keepInTray: z.boolean().default(true),
  welcomed: z.boolean().default(false),
});
export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings = (): Settings => settingsSchema.parse({});

export const backupSchema = z.object({
  kind: z.literal('deskmood-backup'),
  createdAt: z.string(),
  appVersion: z.string(),
  settings: settingsSchema,
});
export type Backup = z.infer<typeof backupSchema>;
