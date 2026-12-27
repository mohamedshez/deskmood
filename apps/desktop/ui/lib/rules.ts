import type { Condition, Platform, Rule } from '@deskmood/core';
import { ruleSchema } from '@deskmood/core';

const newId = () => `rule-${crypto.randomUUID()}`;
const nothing: Rule['then'] = { lookId: null, hideWidgets: false, muteSounds: false, pauseEffects: false };

export const CONDITION_TEXT: Record<Condition['type'], string> = {
  time: 'the time is between',
  'app-running': 'this program is running',
  'on-battery': 'the computer is on battery',
  'cpu-above': 'the processor is above',
  idle: 'nobody has used the computer for',
};

export function newCondition(type: Condition['type']): Condition {
  switch (type) {
    case 'time':
      return { type, from: '22:00', to: '07:00', days: [] };
    case 'app-running':
      return { type, name: '' };
    case 'on-battery':
      return { type };
    case 'cpu-above':
      return { type, percent: 85 };
    case 'idle':
      return { type, minutes: 10 };
  }
}

export const newRule = (): Rule => ({
  id: newId(),
  name: '',
  enabled: true,
  match: 'all',
  when: [newCondition('time')],
  then: nothing,
});

const ZOOM: Record<Platform, string> = { macos: 'zoom.us', windows: 'Zoom.exe', linux: 'zoom' };

export const exampleRules = (platform: Platform): Rule[] => [
  { ...newRule(), name: 'Late evening', then: { ...nothing, lookId: 'night-mail', muteSounds: true } },
  { ...newRule(), name: 'On battery', when: [{ type: 'on-battery' }], then: { ...nothing, pauseEffects: true } },
  {
    ...newRule(),
    name: 'During a Zoom call',
    when: [{ type: 'app-running', name: ZOOM[platform] }],
    then: { ...nothing, hideWidgets: true, muteSounds: true },
  },
];

export function move<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

export function ruleProblem(rule: Rule): string | null {
  const { lookId, hideWidgets, muteSounds, pauseEffects } = rule.then;
  if (!rule.name.trim()) return 'Give the rule a name.';
  if (rule.when.some((c) => c.type === 'app-running' && !c.name.trim())) return 'Choose a program, or type its name.';
  if (lookId === null && !hideWidgets && !muteSounds && !pauseEffects) return 'Choose at least one thing for the rule to do.';
  const checked = ruleSchema.safeParse(rule);
  return checked.success ? null : (checked.error.issues[0]?.message ?? 'Something in this rule is not valid.');
}
