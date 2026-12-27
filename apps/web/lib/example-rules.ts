import type { Facts, Rule } from '@deskmood/core';

const nothing: Rule['then'] = { lookId: null, hideWidgets: false, muteSounds: false, pauseEffects: false };

/** The moments a visitor can switch on. */
export type Moment = 'evening' | 'call' | 'battery';

/** Real rules, in the app's own format, with the sentence that describes each. */
export const EXAMPLES: { moment: Moment; pretend: string; sentence: string; rule: Rule }[] = [
  {
    moment: 'evening',
    pretend: 'It is ten past eleven at night',
    sentence: 'Between 22:00 and 07:00, change the look to Night mail and mute sounds.',
    rule: {
      id: 'evening',
      name: 'Late evening',
      enabled: true,
      match: 'all',
      when: [{ type: 'time', from: '22:00', to: '07:00', days: [] }],
      then: { ...nothing, lookId: 'night-mail', muteSounds: true },
    },
  },
  {
    moment: 'call',
    pretend: 'Zoom is running',
    sentence: 'When Zoom is running, hide widgets and mute sounds.',
    rule: {
      id: 'call',
      name: 'During a call',
      enabled: true,
      match: 'all',
      when: [{ type: 'app-running', name: 'Zoom' }],
      then: { ...nothing, hideWidgets: true, muteSounds: true },
    },
  },
  {
    moment: 'battery',
    pretend: 'The computer is on battery',
    sentence: 'When the computer is on battery, hide widgets and mute sounds.',
    rule: {
      id: 'battery',
      name: 'On battery',
      enabled: true,
      match: 'all',
      when: [{ type: 'on-battery' }],
      then: { ...nothing, pauseEffects: true },
    },
  },
];

export const clockFor = (moments: ReadonlySet<Moment>) => (moments.has('evening') ? '23:10' : '10:08');

export function factsFor(moments: ReadonlySet<Moment>): Facts {
  const [hours, minutes] = clockFor(moments).split(':').map(Number);
  return {
    now: new Date(2026, 3, 14, hours, minutes),
    apps: moments.has('call') ? ['Zoom'] : [],
    onBattery: moments.has('battery'),
    cpuPercent: null,
    idleMinutes: null,
  };
}
