'use client';

import type { CSSProperties, ReactNode } from 'react';
import { contrast, readableOn, WIDGET_IDS, type Look, type WidgetId } from '@deskmood/core';
import { useLook } from '../look-provider';
import { Painting } from '../painting';
import { Stage } from '../ui/stage';
import { AppWindow } from './app-window';
import styles from './studio.module.css';

type Box = { width: number; height: number };
type Place = { x: number; y: number };

/** The size of the drawn desktop, in pixels. A narrow stage shows a smaller desktop, so widgets stay readable. */
const WIDE: Box = { width: 1120, height: 700 };
const NARROW: Box = { width: 640, height: 400 };

/**
 * Names and sizes are the app's own. On the wide desktop each widget is where the app puts it by default:
 * stacked down the right side, the strip at the top centre. On the narrow one they are arranged to fit.
 */
export const WIDGETS: Record<WidgetId, { name: string; about: string; size: Box; wide: Place; narrow: Place }> = {
  clock: {
    name: 'Clock',
    about: 'The time and the date',
    size: { width: 260, height: 120 },
    wide: { x: 844, y: 16 },
    narrow: { x: 364, y: 16 },
  },
  system: {
    name: 'System',
    about: 'Processor, memory and graphics as bars',
    size: { width: 260, height: 150 },
    wide: { x: 844, y: 152 },
    narrow: { x: 364, y: 152 },
  },
  timer: {
    name: 'Timer',
    about: 'Counts down',
    size: { width: 220, height: 120 },
    wide: { x: 884, y: 318 },
    narrow: { x: 16, y: 16 },
  },
  note: {
    name: 'Note',
    about: 'A few lines to keep in sight',
    size: { width: 260, height: 180 },
    wide: { x: 844, y: 454 },
    narrow: { x: 16, y: 152 },
  },
  hud: {
    name: 'Strip',
    about: 'The main figures on one thin line',
    size: { width: 420, height: 40 },
    wide: { x: 350, y: 16 },
    narrow: { x: 110, y: 344 },
  },
};

const SHOWN_FIRST: ReadonlySet<WidgetId> = new Set<WidgetId>(['clock', 'system', 'hud']);

const FIGURES = [
  { label: 'Processor', percent: 18 },
  { label: 'Memory', percent: 46 },
  { label: 'Graphics', percent: 7 },
];

const units = (n: number) => `calc(${n} * var(--u))`;

type Paint = { ink: string; mark: string };

function Bar({ percent, paint }: { percent: number; paint: Paint }) {
  return (
    <div className="relative" style={{ height: units(6) }}>
      <div className="absolute inset-0 opacity-25" style={{ background: paint.ink }} />
      <div className="absolute inset-y-0 left-0" style={{ width: `${percent}%`, background: paint.mark }} />
    </div>
  );
}

const FACES: Record<WidgetId, (props: { paint: Paint; time: string }) => ReactNode> = {
  clock: ({ time }) => (
    <div className="flex h-full flex-col justify-center">
      <span className="font-extrabold tracking-tight [font-stretch:112%]" style={{ fontSize: units(56), lineHeight: 1 }}>
        {time}
      </span>
      <span className="font-medium" style={{ fontSize: units(15), marginTop: units(8) }}>
        Tuesday 14 April
      </span>
    </div>
  ),
  system: ({ paint }) => (
    <div className="flex h-full flex-col justify-center" style={{ gap: units(12) }}>
      {FIGURES.map(({ label, percent }) => (
        <div key={label}>
          <div className="flex justify-between font-semibold" style={{ fontSize: units(13), marginBottom: units(5) }}>
            <span>{label}</span>
            <span>{percent}%</span>
          </div>
          <Bar percent={percent} paint={paint} />
        </div>
      ))}
    </div>
  ),
  timer: ({ paint }) => (
    <div className="flex h-full flex-col justify-center" style={{ gap: units(12) }}>
      <span className="font-extrabold tracking-tight [font-stretch:112%]" style={{ fontSize: units(44), lineHeight: 1 }}>
        18:20
      </span>
      <Bar percent={73} paint={paint} />
    </div>
  ),
  note: () => (
    <div style={{ fontSize: units(15), lineHeight: 1.5, paddingTop: units(14) }}>
      Water the plants
      <br />
      Send the photos to Ana
      <br />
      Library books back by Friday
    </div>
  ),
  hud: ({ time }) => (
    <div className="flex h-full items-center justify-between whitespace-nowrap" style={{ fontSize: units(12.5) }}>
      <span className="font-extrabold" style={{ fontSize: units(15) }}>
        {time}
      </span>
      {FIGURES.map(({ label, percent }) => (
        <span key={label}>
          {label} <strong>{percent}%</strong>
        </span>
      ))}
    </div>
  ),
};

function Widget({ id, look, time, on }: { id: WidgetId; look: Look; time: string; on: boolean }) {
  const { size, wide, narrow } = WIDGETS[id];
  const Face = FACES[id];
  const ink = readableOn(look.base);
  const mark = look.stripes.find((stripe) => contrast(stripe, look.base) >= 3) ?? ink;
  const style = {
    '--x': wide.x,
    '--y': wide.y,
    '--narrow-x': narrow.x,
    '--narrow-y': narrow.y,
    width: units(size.width),
    height: units(size.height),
    paddingLeft: units(16),
    paddingRight: units(16),
    borderLeft: `${units(8)} solid ${look.stripes[0]}`,
    background: look.base,
    color: ink,
  } as CSSProperties;
  return (
    <div className={styles.widget} data-on={on || undefined} style={style}>
      <Face paint={{ ink, mark }} time={time} />
    </div>
  );
}

function describe(look: Look, widgets: ReadonlySet<WidgetId>, appOpen: boolean): string {
  const names = WIDGET_IDS.filter((id) => widgets.has(id)).map((id) => WIDGETS[id].name.toLowerCase());
  const list = new Intl.ListFormat('en-GB').format(names);
  return `Drawing of a desktop wearing ${look.name}, with ${names.length ? `these widgets: ${list}` : 'no widgets showing'}${appOpen ? '. The app is open at its list of looks' : ''}.`;
}

type Props = {
  /** The look to draw. The chosen look when left out. */
  look?: Look;
  widgets?: ReadonlySet<WidgetId>;
  time?: string;
  /** Shows the app's window, as while choosing a look. */
  appOpen?: boolean;
  className?: string;
  /** Laid over the desktop. */
  children?: ReactNode;
};

/** The product: a whole desktop in one look, filling a 16 by 10 stage of any width. */
export function DesktopStage({ look, widgets = SHOWN_FIRST, time = '10:08', appOpen = false, className = '', children }: Props) {
  const { look: chosen } = useLook();
  const drawn = look ?? chosen;
  return (
    <Stage className={`${styles.stage} ${className}`}>
      <Painting look={drawn} width={WIDE.width} height={WIDE.height} />
      <div
        role="img"
        aria-label={describe(drawn, widgets, appOpen)}
        className={styles.desk}
        style={{ '--wide': WIDE.width, '--narrow': NARROW.width } as CSSProperties}
      >
        {WIDGET_IDS.map((id) => (
          <Widget key={id} id={id} look={drawn} time={time} on={widgets.has(id)} />
        ))}
        {appOpen && <AppWindow applied={drawn} />}
      </div>
      {children}
    </Stage>
  );
}

export { SHOWN_FIRST };
