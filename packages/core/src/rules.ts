import { findLook } from './looks';
import type { Condition, Rule, Settings } from './schema';

/** What the rule engine knows right now. null means "cannot tell", which never matches. */
export type Facts = {
  now: Date;
  /** Names of running programs, any case, with or without ".exe" or ".app". */
  apps: readonly string[] | null;
  onBattery: boolean | null;
  cpuPercent: number | null;
  idleMinutes: number | null;
};

export type Effects = {
  /** Look chosen by a rule, or null to keep the user's own. */
  lookId: string | null;
  widgetsHidden: boolean;
  soundsMuted: boolean;
  /** Names of the rules in effect, for "why is this happening?". */
  activeRules: { id: string; name: string }[];
};

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const appName = (n: string) => n.trim().toLowerCase().replace(/\.(exe|app)$/, '');

export function conditionHolds(c: Condition, f: Facts): boolean {
  switch (c.type) {
    case 'time': {
      const at = f.now.getHours() * 60 + f.now.getMinutes();
      const from = minutes(c.from);
      const to = minutes(c.to);
      const overnight = to <= from;
      const inside = overnight ? at >= from || at < to : at >= from && at < to;
      if (!inside) return false;
      if (c.days.length === 0) return true;
      // After midnight, an overnight range still belongs to the day it started.
      const started = overnight && at < to ? (f.now.getDay() + 6) % 7 : f.now.getDay();
      return c.days.includes(started);
    }
    case 'app-running':
      return f.apps !== null && f.apps.some((a) => appName(a) === appName(c.name));
    case 'on-battery':
      return f.onBattery === true;
    case 'cpu-above':
      return f.cpuPercent !== null && f.cpuPercent > c.percent;
    case 'idle':
      return f.idleMinutes !== null && f.idleMinutes >= c.minutes;
  }
}

export function ruleHolds(rule: Rule, facts: Facts): boolean {
  if (!rule.enabled) return false;
  const check = (c: Condition) => conditionHolds(c, facts);
  return rule.match === 'all' ? rule.when.every(check) : rule.when.some(check);
}

type RuleSettings = Pick<Settings, 'rules' | 'paused'> & Partial<Pick<Settings, 'customLooks'>>;

/**
 * Works out the combined effect. Rules higher in the list win when two choose a look.
 * A look that was deleted cannot win. Without `customLooks`, only the included looks exist.
 */
export function resolveEffects(settings: RuleSettings, facts: Facts): Effects {
  if (settings.paused) return { lookId: null, widgetsHidden: true, soundsMuted: true, activeRules: [] };
  const active = settings.rules.filter((r) => ruleHolds(r, facts));
  return {
    lookId: active.find((r) => findLook(r.then.lookId, settings.customLooks))?.then.lookId ?? null,
    widgetsHidden: active.some((r) => r.then.hideWidgets || r.then.pauseEffects),
    soundsMuted: active.some((r) => r.then.muteSounds || r.then.pauseEffects),
    activeRules: active.map(({ id, name }) => ({ id, name })),
  };
}
