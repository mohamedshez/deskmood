import { findLook, type AppState, type Condition, type Look, type Pattern, type Rule, type SoundEvent, type Voice, type WidgetId } from '@deskmood/core';

/** Every name and sentence that describes a setting, in one place. */

export const WIDGET_TEXT: Record<WidgetId, { name: string; about: string }> = {
  clock: { name: 'Clock', about: 'The time and the date.' },
  system: { name: 'System', about: 'Processor, memory and graphics as bars.' },
  timer: { name: 'Timer', about: 'Counts down, then plays the timer sound if it is on.' },
  note: { name: 'Note', about: 'A few lines you want to keep in sight.' },
  hud: { name: 'Strip', about: 'Time, processor, memory and graphics on one thin line.' },
};

export const SOUND_TEXT: Record<SoundEvent, string> = {
  startup: 'The app starts',
  'look-changed': 'The look changes',
  hourly: 'On the hour',
  'timer-done': 'The timer ends',
  'battery-low': 'The battery is low',
  'cpu-busy': 'The processor stays busy',
};

export const VOICE_TEXT: Record<Voice, string> = {
  chime: 'Chime',
  tick: 'Tick',
  horn: 'Horn',
  wood: 'Wood',
  bell: 'Bell',
  drop: 'Drop',
};

export const PATTERN_TEXT: Record<Pattern, string> = {
  sash: 'Sash',
  hoops: 'Hoops',
  chevron: 'Chevron',
  pinstripe: 'Pinstripe',
  split: 'Waterline',
  roundel: 'Roundel',
};

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** “a, b or c” */
export const join = (parts: string[], word: string) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${word} ${parts.at(-1)}`;

function daysText(days: number[]): string {
  const key = [...days].sort().join('');
  if (key === '' || key === '0123456') return '';
  if (key === '12345') return ' on weekdays';
  if (key === '06') return ' at the weekend';
  return ` on ${join([...days].sort().map((d) => DAYS[d] ?? ''), 'or')}`;
}

export function conditionText(c: Condition): string {
  switch (c.type) {
    case 'time':
      return `it is between ${c.from} and ${c.to}${daysText(c.days)}`;
    case 'app-running':
      return `${c.name} is running`;
    case 'on-battery':
      return 'the computer is on battery';
    case 'cpu-above':
      return `the processor is above ${c.percent}%`;
    case 'idle':
      return `nobody has used the computer for ${c.minutes} ${c.minutes === 1 ? 'minute' : 'minutes'}`;
  }
}

export function ruleSentence(rule: Rule, customLooks: readonly Look[]): string {
  const { lookId, hideWidgets, muteSounds, pauseEffects } = rule.then;
  const then: string[] = [];
  if (lookId !== null) {
    const look = findLook(lookId, customLooks);
    then.push(look ? `change the look to ${look.name}` : 'change to a look that was deleted');
  }
  if (hideWidgets || pauseEffects) then.push('hide widgets');
  if (muteSounds || pauseEffects) then.push('mute sounds');
  const when = join(rule.when.map(conditionText), rule.match === 'all' ? 'and' : 'or');
  return `When ${when}, ${then.length ? join(then, 'and') : 'do nothing'}.`;
}

/** What the rules in effect are doing now, or null when no rule is in effect. */
export function effectsText({ effects, settings }: Pick<AppState, 'effects' | 'settings'>): string | null {
  if (settings.paused || effects.activeRules.length === 0) return null;
  const doing: string[] = [];
  const look = findLook(effects.lookId, settings.customLooks);
  if (look) doing.push(`the look is ${look.name}`);
  if (effects.widgetsHidden) doing.push('widgets are hidden');
  if (effects.soundsMuted) doing.push('sounds are muted');
  const names = join(effects.activeRules.map((r) => `“${r.name}”`), 'and');
  return `${effects.activeRules.length > 1 ? 'The rules' : 'The rule'} ${names} ${effects.activeRules.length > 1 ? 'are' : 'is'} in effect: ${doing.length ? join(doing, 'and') : 'nothing to change'}.`;
}
