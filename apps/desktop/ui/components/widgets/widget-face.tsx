'use client';

import type { WidgetId } from '@deskmood/core';
import { useAppState } from '../../lib/app';
import { WIDGET_SIZE, widgetPaint, type WidgetPaint } from '../../lib/widget-paint';
import { ClockFace } from './clock-face';
import { HudFace } from './hud-face';
import { NoteFace } from './note-face';
import { SystemFace } from './system-face';
import { TimerFace } from './timer-face';

/** `live` is false in previews and while the mouse passes through, so nothing looks pressable when it is not. */
export type FaceProps = { paint: WidgetPaint; live: boolean };

const FACES: Record<WidgetId, (props: FaceProps) => React.ReactNode> = {
  clock: ClockFace,
  system: SystemFace,
  timer: TimerFace,
  note: NoteFace,
  hud: HudFace,
};

/** One widget at its base size, painted in the current look. The same code draws the window and its preview. */
export function WidgetFace({ id, live }: { id: WidgetId; live: boolean }) {
  const { settings, currentLook } = useAppState();
  const paint = widgetPaint(currentLook);
  const Face = FACES[id];
  return (
    <div
      className="relative overflow-hidden tabular-nums"
      style={{ ...WIDGET_SIZE[id], background: paint.base, color: paint.ink, opacity: settings.widgets[id].opacity }}
    >
      <div className="absolute inset-y-0 left-0 w-2" style={{ background: paint.band }} />
      <div className="size-full pl-2">
        <Face paint={paint} live={live} />
      </div>
    </div>
  );
}
