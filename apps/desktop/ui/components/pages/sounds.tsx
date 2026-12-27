'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { SOUND_EVENTS, VOICES, type Cue, type SoundEvent } from '@deskmood/core';
import { useAppState, useSave } from '../../lib/app';
import { SOUND_TEXT, VOICE_TEXT } from '../../lib/describe';
import { percent } from '../../lib/format';
import { playCue } from '../../lib/voices';
import { ErrorText, IconButton, PageTitle, Slider, Switch } from '../controls';

const show = (value: number) => percent(value * 100);

export function Sounds() {
  const { settings, effects } = useAppState();
  const { save, error } = useSave();
  const { enabled, volume } = settings.sounds;

  return (
    <div className="page">
      <PageTitle note="Short sounds for a few moments. All of them are off until you turn them on.">Sounds</PageTitle>
      <div className="grid gap-x-14 gap-y-4 border-t border-line py-6 sm:grid-cols-2">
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

      <table className="w-full text-left">
        <thead className="text-small text-muted">
          <tr>
            <th scope="col" className="py-2 pr-4 font-normal">
              Play when
            </th>
            <th scope="col" className="py-2 pr-4 font-normal">
              Sound
            </th>
            <th scope="col" className="w-[32%] py-2 pr-2 font-normal">
              Volume
            </th>
            <th scope="col" className="py-2">
              <span className="sr-only">Listen</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {SOUND_EVENTS.map((event) => (
            <CueRow key={event} event={event} cue={settings.sounds.cues[event]} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CueRow({ event, cue }: { event: SoundEvent; cue: Cue }) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const [silent, setSilent] = useState(false);
  const name = SOUND_TEXT[event];
  const change = (part: Partial<Cue>) => void save({ sounds: { cues: { [event]: part } } });

  function listen() {
    playCue(cue, settings.sounds.volume).then(
      () => setSilent(false),
      () => setSilent(true),
    );
  }

  return (
    <tr className="border-t border-line align-middle">
      <th scope="row" className="py-2.5 pr-4 font-normal">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={cue.enabled}
            onChange={(e) => change({ enabled: e.target.checked })}
          />
          <span className="font-semibold">{name}</span>
        </label>
        <ErrorText>{error ?? (silent ? 'This computer could not play the sound.' : null)}</ErrorText>
      </th>
      <td className="py-2.5 pr-4">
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
      </td>
      <td className="py-2.5 pr-2">
        <Slider bare label={`Volume: ${name}`} value={cue.volume} min={0} max={1} step={0.05} show={show} onChange={(volume) => change({ volume })} />
      </td>
      <td className="py-2.5 text-right">
        <IconButton label={`Listen to ${VOICE_TEXT[cue.voice]}`} onClick={listen}>
          <Play size={16} aria-hidden fill="currentColor" />
        </IconButton>
      </td>
    </tr>
  );
}
