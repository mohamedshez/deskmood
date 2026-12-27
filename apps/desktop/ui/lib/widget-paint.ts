import { contrast, readableOn, type Look, type WidgetId } from '@deskmood/core';

/** Sizes at scale 1. The main process makes its windows the same size. */
export const WIDGET_SIZE: Record<WidgetId, { width: number; height: number }> = {
  clock: { width: 260, height: 120 },
  system: { width: 260, height: 150 },
  timer: { width: 220, height: 120 },
  note: { width: 260, height: 180 },
  hud: { width: 420, height: 40 },
};

export type WidgetPaint = { base: string; ink: string; mark: string; band: string };

const NEUTRAL = '#17191B';

/** Widget colours for a look. `mark` is for bars, so it must stand out from the base. */
export function widgetPaint(look: Look | null): WidgetPaint {
  const base = look?.base ?? NEUTRAL;
  const ink = readableOn(base);
  const mark = look?.stripes.find((s) => contrast(s, base) >= 3) ?? ink;
  return { base, ink, mark, band: look?.stripes[0] ?? ink };
}
