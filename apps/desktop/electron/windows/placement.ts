import { WIDGET_IDS, type Settings, type WidgetId } from '@deskmood/core';

export type Area = { x: number; y: number; width: number; height: number };

/** Sizes in CSS pixels at scale 1. The interface draws to exactly these. */
export const BASE_SIZE: Record<WidgetId, { width: number; height: number }> = {
  clock: { width: 260, height: 120 },
  system: { width: 260, height: 150 },
  timer: { width: 220, height: 120 },
  note: { width: 260, height: 180 },
  hud: { width: 420, height: 40 },
};

const GAP = 16;

const overlap = (a: Area, b: Area) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** Moves a widget fully onto the screen it is mostly on, or null when it is on none, such as an unplugged one. */
export function keepOnScreen(widget: Area, areas: readonly Area[]): Area | null {
  const [best] = [...areas].sort((a, b) => overlap(widget, b) - overlap(widget, a));
  if (!best || overlap(widget, best) === 0) return null;
  const x = Math.max(best.x, Math.min(widget.x, best.x + best.width - widget.width));
  const y = Math.max(best.y, Math.min(widget.y, best.y + best.height - widget.height));
  return { ...widget, x, y };
}

/**
 * Where each widget goes. Those without a place of their own stack down the right side of the main screen,
 * each keeping its slot whether or not the others are on. The strip goes to the top centre.
 */
export function placeWidgets(widgets: Settings['widgets'], areas: readonly Area[], main: Area): Record<WidgetId, Area> {
  let top = main.y + GAP;
  const place = (id: WidgetId): Area => {
    const { x, y, scale } = widgets[id];
    const size = { width: Math.round(BASE_SIZE[id].width * scale), height: Math.round(BASE_SIZE[id].height * scale) };
    let slot: Area;
    if (id === 'hud') {
      slot = { ...size, x: Math.round(main.x + (main.width - size.width) / 2), y: main.y + GAP };
    } else {
      slot = { ...size, x: main.x + main.width - size.width - GAP, y: top };
      top += size.height + GAP;
    }
    const own = x === null || y === null ? null : keepOnScreen({ ...size, x, y }, areas);
    return own ?? keepOnScreen(slot, [main]) ?? slot;
  };
  return Object.fromEntries(WIDGET_IDS.map((id) => [id, place(id)])) as Record<WidgetId, Area>;
}
