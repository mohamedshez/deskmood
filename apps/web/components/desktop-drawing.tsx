import type { ReactNode } from 'react';
import { contrast, readableOn, type Look } from '@deskmood/core';
import { Painting } from './painting';

const units = (n: number) => `calc(${n} * var(--u))`;

type Side = 'top' | 'right' | 'bottom' | 'left';
type WidgetProps = {
  look: Look;
  width: number;
  height: number;
  at: Partial<Record<Side, number>>;
  className?: string;
  children: ReactNode;
};

/** A widget at its real size and in its real colours: the look's base, with a band of its first stripe. */
function Widget({ look, width, height, at, className = '', children }: WidgetProps) {
  const place = Object.fromEntries(Object.entries(at).map(([side, n]) => [side, units(n)]));
  return (
    <div
      className={`desk-item ${className}`}
      style={{
        ...place,
        width: units(width),
        height: units(height),
        paddingLeft: units(24),
        paddingRight: units(16),
        background: look.base,
        color: readableOn(look.base),
        borderLeft: `${units(8)} solid ${look.stripes[0]}`,
      }}
    >
      {children}
    </div>
  );
}

const FIGURES = [
  { label: 'Processor', percent: 18 },
  { label: 'Memory', percent: 46 },
  { label: 'Graphics', percent: 7 },
];

function Figures({ look }: { look: Look }) {
  const ink = readableOn(look.base);
  const mark = look.stripes.find((stripe) => contrast(stripe, look.base) >= 3) ?? ink;
  return FIGURES.map(({ label, percent }) => (
    <div key={label}>
      <div className="flex justify-between font-semibold" style={{ fontSize: units(14) }}>
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div className="relative" style={{ height: units(6), marginTop: units(4) }}>
        <div className="absolute inset-0 opacity-25" style={{ background: ink }} />
        <div className="absolute inset-y-0 left-0" style={{ width: `${percent}%`, background: mark }} />
      </div>
    </div>
  ));
}

type Props = { look: Look; widgets: boolean; time: string };

/** A drawing of a desktop, with widgets at their real sizes and example figures. */
export function DesktopDrawing({ look, widgets, time }: Props) {
  const shown = widgets ? 'a clock, a system monitor and a thin strip of figures' : 'its widgets hidden';
  return (
    <div className="desk" role="img" aria-label={`Drawing of a desktop wearing ${look.name}, with ${shown}.`}>
      <div style={{ background: look.base }}>
        <Painting look={look} width={1000} height={625} className="absolute inset-0 h-full w-full" />
        {widgets && (
          <>
            <Widget look={look} width={260} height={120} at={{ left: 32, top: 32 }} className="flex flex-col justify-center">
              <span className="font-extrabold tracking-tight [font-stretch:112%]" style={{ fontSize: units(56), lineHeight: 1 }}>
                {time}
              </span>
              <span className="font-medium" style={{ fontSize: units(15), marginTop: units(8) }}>
                Tuesday 14 April
              </span>
            </Widget>
            <Widget look={look} width={260} height={150} at={{ left: 32, bottom: 32 }} className="flex flex-col justify-evenly">
              <Figures look={look} />
            </Widget>
            <Widget
              look={look}
              width={420}
              height={40}
              at={{ right: 32, bottom: 32 }}
              className="desk-wide flex items-center justify-between whitespace-nowrap"
            >
              <span className="font-extrabold" style={{ fontSize: units(15) }}>
                {time}
              </span>
              {FIGURES.map(({ label, percent }) => (
                <span key={label} style={{ fontSize: units(12.5) }}>
                  {label} <strong>{percent}%</strong>
                </span>
              ))}
            </Widget>
          </>
        )}
      </div>
    </div>
  );
}
