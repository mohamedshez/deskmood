export type DraftHistory<T> = {
  past: readonly T[];
  now: T;
  future: readonly T[];
  /** The field being edited. More edits to it join the last step until the history is sealed. */
  open: string | null;
};

export const startHistory = <T>(now: T): DraftHistory<T> => ({ past: [], now, future: [], open: null });

/** Without a field name, the edit is always a step of its own. */
export function edit<T extends object>(h: DraftHistory<T>, part: Partial<T>, field: string | null = null): DraftHistory<T> {
  const keys = Object.keys(part) as (keyof T)[];
  if (keys.every((key) => part[key] === h.now[key])) return h;
  const joins = field !== null && field === h.open;
  return { past: joins ? h.past : [...h.past, h.now], now: { ...h.now, ...part }, future: [], open: field };
}

/** Ends the step, so the next edit starts a new one. */
export const seal = <T>(h: DraftHistory<T>): DraftHistory<T> => (h.open === null ? h : { ...h, open: null });

export function undo<T>(h: DraftHistory<T>): DraftHistory<T> {
  const now = h.past.at(-1);
  return now === undefined ? h : { past: h.past.slice(0, -1), now, future: [h.now, ...h.future], open: null };
}

export function redo<T>(h: DraftHistory<T>): DraftHistory<T> {
  const [now, ...future] = h.future;
  return now === undefined ? h : { past: [...h.past, h.now], now, future, open: null };
}

/** Reads #RGB or #RRGGBB, with or without the #, as #RRGGBB in capitals. Anything else is null. */
export function parseHex(text: string): string | null {
  const digits = /^\s*#?([0-9a-f]{3}|[0-9a-f]{6})\s*$/i.exec(text)?.[1]?.toUpperCase();
  if (!digits) return null;
  return `#${digits.length === 3 ? digits.replace(/./g, '$&$&') : digits}`;
}
