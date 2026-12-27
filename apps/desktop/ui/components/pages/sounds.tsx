'use client';

import { useState } from 'react';
import { BatteryLow, Clock, Cpu, Palette, Play, Power, Timer, Volume2, type LucideIcon } from 'lucide-react';
import { SOUND_EVENTS, VOICES, type Cue, type SoundEvent } from '@deskmood/core';
import { useAppState, useSave } from '../../lib/app';
import { SOUND_TEXT, VOICE_TEXT } from '../../lib/describe';
import { percent } from '../../lib/format';
import { playCue } from '../../lib/voices';
import { Cards, ErrorText, IconButton, PageTitle, Slider, Switch } from '../controls';

const ICON: Record<SoundEvent, LucideIcon> = {
  startup: Power,
  'look-changed': Palette,
  hourly: Clock,
  'timer-done': Timer,
  'battery-low': BatteryLow,
  'cpu-busy': Cpu,
};

const show = (value: number) => percent(value * 100);

export function Sounds() {
  const { settings, effects } = useAppState();
  const { save, error } = useSave();
  const { enabled, volume } = settings.sounds;

  return (
    <div className="page">
      <PageTitle note="Short sounds for a few moments. All of them are off until you turn them on.">Sounds</PageTitle>
      <div className="mb-4 grid items-center gap-x-14 gap-y-4 rounded-card border border-line bg-card p-5 sm:grid-cols-2">
        <Switch label="Play sounds" checked={enabled} onChange={(on) => void save({ sounds: { enabled: on } })} />
        <Slider
          label="Overall volume"
          value={volume}
          min={0}
          max={1}
          step={0.05}
          show={show}
          onChange={(next) => void save({ sounds: { volume: next } })}
        />
      </div>
      <ErrorText>{error}</ErrorText>
      {effects.soundsMuted && enabled && (
        <p className="mb-4 text-warn">Sounds are muted right now by {settings.paused ? '“Pause everything”' : 'a rule'}.</p>
      )}

      <Cards>
        {SOUND_EVENTS.map((event) => (
          <CueCard key={event} event={event} cue={settings.sounds.cues[event]} />
        ))}
      </Cards>
    </div>
  );
}

function CueCard({ event, cue }: { event: SoundEvent; cue: Cue }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const [silent, setSilent] = useState(false);
  const name = SOUND_TEXT[event];
  const Icon = ICON[event];
  const change = (part: Partial<Cue>) => void save({ sounds: { cues: { [event]: part } } });

  function listen() {
    playCue(cue, settings.sounds.volume).then(
      () => setSilent(false),
      () => setSilent(true),
    );
  }

  return (
    <section aria-label={name} className="min-w-0 space-y-4 self-stretch rounded-card border border-line bg-card p-5">
      <label className="flex items-center gap-3.5">
        <span className="flex size-10 flex-none items-center justify-center rounded-control bg-panel">
          <Icon size={19} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-lead leading-snug font-bold">{name}</span>
        <input type="checkbox" role="switch" className="switch" checked={cue.enabled} onChange={(e) => change({ enabled: e.target.checked })} />
      </label>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-1">
          <select
            aria-label={`Sound: ${name}`}
            className="field"
            value={cue.voice}
            onChange={(e) => change({ voice: VOICES.find((v) => v === e.target.value) ?? cue.voice })}
          >
            {VOICES.map((v) => (
              <option key={v} value={v}>
                {VOICE_TEXT[v]}
              </option>
            ))}
          </select>
          <IconButton label={`Listen to ${VOICE_TEXT[cue.voice]}`} onClick={listen}>
            <Play size={16} aria-hidden fill="currentColor" />
          </IconButton>
        </div>
        <div className="flex min-w-48 flex-1 items-center gap-3">
          <Volume2 size={17} aria-hidden className="flex-none text-muted" />
          <div className="min-w-0 flex-1">
            <Slider bare label={`Volume: ${name}`} value={cue.volume} min={0} max={1} step={0.05} show={show} onChange={(volume) => change({ volume })} />
          </div>
        </div>
      </div>
      <ErrorText>{error ?? (silent ? 'This computer could not play the sound.' : null)}</ErrorText>
    </section>
  );
}
