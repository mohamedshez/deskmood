import { SOUND_EVENTS, WIDGET_IDS, type Settings, type SettingsPatch } from '@deskmood/core';

const mergeEach = <K extends string, V>(keys: readonly K[], from: Record<K, V>, changes?: { [P in K]?: Partial<V> }) =>
  Object.fromEntries(keys.map((key) => [key, { ...from[key], ...changes?.[key] }])) as Record<K, V>;

/** Merges a patch the same way the main process does, so the interface can show a change before it is saved. */
export function applyPatch(settings: Settings, patch: SettingsPatch): Settings {
  const { widgets, sounds, apply, ...flat } = patch;
  return {
    ...settings,
    ...flat,
    apply: { ...settings.apply, ...apply },
    widgets: mergeEach(WIDGET_IDS, settings.widgets, widgets),
    sounds: { ...settings.sounds, ...sounds, cues: mergeEach(SOUND_EVENTS, settings.sounds.cues, sounds?.cues) },
  };
}
