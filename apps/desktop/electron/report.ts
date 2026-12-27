import { BRAND, SOUND_EVENTS, WIDGET_IDS, type AppState } from '@deskmood/core';

export type ReportFacts = {
  arch: string;
  electron: string;
  screens: { width: number; height: number; scale: number }[];
  packaged: boolean;
};

/** What someone needs to look into a problem. Counts only: no names, notes, paths or lists of programs. */
export function reportText(state: AppState, { arch, electron, screens, packaged }: ReportFacts): string {
  const { settings } = state;
  const lines = [
    `${BRAND.name} ${state.version}${packaged ? '' : ' (development)'}`,
    `System: ${state.osName}, ${arch}`,
    `Electron: ${electron}`,
    `Screens: ${screens.map(({ width, height, scale }) => `${width}x${height} at ${scale}x`).join(', ')}`,
    '',
    'What works here',
    ...state.capabilities.map(({ label, state: level, detail }) => `- ${label}: ${level}. ${detail}`),
    '',
    'In use',
    `- Look applied: ${state.currentLook ? 'yes' : 'no'}`,
    `- Own picture: ${settings.picture ? 'yes' : 'no'}`,
    `- Original desktop recorded: ${state.original ? 'yes' : 'no'}`,
    `- Own looks: ${settings.customLooks.length}`,
    `- Widgets on: ${WIDGET_IDS.filter((id) => settings.widgets[id].enabled).length}`,
    `- Rules: ${settings.rules.length}, in effect: ${state.effects.activeRules.length}`,
    `- Sounds: ${settings.sounds.enabled ? SOUND_EVENTS.filter((event) => settings.sounds.cues[event].enabled).length : 'off'}`,
    `- Paused: ${settings.paused ? 'yes' : 'no'}`,
    `- Opens at login: ${settings.launchAtLogin ? 'yes' : 'no'}`,
    `- A problem is showing: ${state.problem ? 'yes' : 'no'}`,
  ];
  return `${lines.join('\n')}\n`;
}
