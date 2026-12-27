'use client';

import { useState } from 'react';
import { WIDGET_IDS, type WidgetId, type WidgetSettings } from '@deskmood/core';
import { useAppState, useNow, useRun, useSave, useStore } from '../../lib/app';
import { WIDGET_TEXT } from '../../lib/describe';
import { countdown, percent } from '../../lib/format';
import { WIDGET_SIZE } from '../../lib/widget-paint';
import { Button, Check, Choice, ErrorText, PageTitle, Slider } from '../controls';
import { NoteField } from '../note-field';
import { WidgetFace } from '../widgets/widget-face';

const PREVIEW_WIDTH = 260;

export function Widgets() {
  const { capabilities } = useAppState();
  const limits = capabilities.filter((c) => (c.id === 'widgets' || c.id === 'click-through') && c.state !== 'ready');
  return (
    <div className="page">
      <PageTitle note="Small windows on your desktop, painted in the current look.">Widgets</PageTitle>
      {limits.map((c) => (
        <p key={c.id} className="mb-4 text-warn">
          {c.label}: {c.detail}
        </p>
      ))}
      <Arrange />
      {WIDGET_IDS.map((id) => (
        <WidgetRow key={id} id={id} />
      ))}
    </div>
  );
}

function Arrange() {
  const { arranging, settings } = useAppState();
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const none = WIDGET_IDS.every((id) => !settings.widgets[id].enabled);
  return (
    <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button kind={arranging ? 'main' : 'plain'} disabled={busy || (none && !arranging)} onClick={() => void run(() => api.setArranging(!arranging))}>
        {arranging ? 'Finish moving' : 'Move widgets'}
      </Button>
      <p className="text-muted" aria-live="polite">
        {arranging
          ? 'Drag any widget on the desktop. Its place is saved as you go.'
          : none
            ? 'Turn on a widget first.'
            : 'Shows an outline on every widget so you can drag it.'}
      </p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function WidgetRow({ id }: { id: WidgetId }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const widget = settings.widgets[id];
  const { name, about } = WIDGET_TEXT[id];
  const change = (part: Partial<WidgetSettings>) => void save({ widgets: { [id]: part } });

  return (
    <section aria-label={name} className="grid gap-x-10 gap-y-5 border-t border-line py-7 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Preview id={id} />
      <div className="min-w-0 space-y-5">
        <label className="flex items-start justify-between gap-6">
          <span>
            <span className="block text-lead font-bold">{name}</span>
            <span className="text-muted">{about}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="switch mt-1"
            checked={widget.enabled}
            onChange={(e) => change({ enabled: e.target.checked })}
          />
        </label>
        {id === 'timer' && <TimerControls />}
        {widget.enabled && (
          <>
            {(id === 'clock' || id === 'hud') && <ClockChoice id={id} />}
            {id === 'note' && <NoteField className="field block h-24 w-full resize-y" />}
            <Placement id={id} widget={widget} change={change} />
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </section>
  );
}

function Preview({ id }: { id: WidgetId }) {
  const { width, height } = WIDGET_SIZE[id];
  const zoom = Math.min(1, PREVIEW_WIDTH / width);
  return (
    <div aria-hidden inert style={{ width: width * zoom, height: height * zoom }}>
      <div style={{ zoom }}>
        <WidgetFace id={id} live={false} />
      </div>
    </div>
  );
}

type PlacementProps = { id: WidgetId; widget: WidgetSettings; change: (part: Partial<WidgetSettings>) => void };

function Placement({ id, widget, change }: PlacementProps) {
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const show = (value: number) => percent(value * 100);
  return (
    <>
      <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        <Slider label="Opacity" value={widget.opacity} min={0.2} max={1} step={0.05} show={show} onChange={(opacity) => change({ opacity })} />
        <Slider label="Size" value={widget.scale} min={0.75} max={2} step={0.05} show={show} onChange={(scale) => change({ scale })} />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Check label="Clicks pass through" checked={widget.clickThrough} onChange={(clickThrough) => change({ clickThrough })} />
        <Check label="Keep above other windows" checked={widget.onTop} onChange={(onTop) => change({ onTop })} />
        <Button disabled={busy} onClick={() => void run(() => api.resetWidgetPosition(id))}>
          Reset position
        </Button>
      </div>
      {widget.clickThrough && (id === 'note' || id === 'timer') && (
        <p className="text-small text-muted">
          To {id === 'note' ? 'write in the widget itself' : 'start the timer from the widget'}, turn off “Clicks pass through”.
        </p>
      )}
      <ErrorText>{error}</ErrorText>
    </>
  );
}

const HOURS = [
  { value: '24', label: '24 hour' },
  { value: '12', label: '12 hour' },
] as const;

function ClockChoice({ id }: { id: WidgetId }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  return (
    <>
      <Choice
        legend={`${WIDGET_TEXT[id].name}: time shown as`}
        hideLegend
        value={settings.clock24h ? '24' : '12'}
        options={HOURS}
        onChange={(value) => void save({ clock24h: value === '24' })}
      />
      <ErrorText>{error}</ErrorText>
    </>
  );
}

function TimerControls() {
  const { timer } = useAppState();
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const [minutes, setMinutes] = useState('25');
  const now = useNow(1000);
  const amount = Number(minutes);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= 1440;

  if (timer) {
    return (
      <div className="flex flex-wrap items-center gap-4">
        <Button disabled={busy} onClick={() => void run(() => api.stopTimer())}>
          Stop
        </Button>
        <p className="tabular-nums">{countdown(timer.endsAt - now)} left</p>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void run(() => api.startTimer(amount));
      }}
    >
      <label className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          max={1440}
          required
          className="field w-20 tabular-nums"
          value={minutes}
          aria-label="Timer length in minutes"
          onChange={(e) => setMinutes(e.target.value)}
        />
        minutes
      </label>
      <Button type="submit" disabled={busy}>
        Start
      </Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
