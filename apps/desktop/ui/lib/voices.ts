import type { Cue, Voice } from '@deskmood/core';

type Partial = { type: OscillatorType; from: number; to?: number; at?: number; gain: number; length: number; attack?: number };

/** Each voice is a few decaying tones. Every tone starts and ends at silence, so nothing clicks. */
export const VOICE_PARTIALS: Record<Voice, Partial[]> = {
  chime: [
    { type: 'sine', from: 659.3, gain: 0.5, length: 0.9 },
    { type: 'sine', from: 987.8, at: 0.11, gain: 0.42, length: 1.1 },
    { type: 'sine', from: 1975.5, at: 0.11, gain: 0.07, length: 0.5 },
  ],
  tick: [
    { type: 'triangle', from: 1900, to: 1250, gain: 0.4, length: 0.06, attack: 0.002 },
    { type: 'sine', from: 620, to: 480, gain: 0.3, length: 0.08, attack: 0.002 },
  ],
  horn: [
    { type: 'triangle', from: 220, gain: 0.42, length: 0.7, attack: 0.06 },
    { type: 'triangle', from: 277.2, gain: 0.32, length: 0.7, attack: 0.06 },
    { type: 'sine', from: 440, gain: 0.12, length: 0.55, attack: 0.08 },
  ],
  wood: [
    { type: 'sine', from: 540, to: 390, gain: 0.7, length: 0.13, attack: 0.002 },
    { type: 'triangle', from: 1120, to: 880, gain: 0.16, length: 0.05, attack: 0.002 },
  ],
  bell: [
    { type: 'sine', from: 523.3, gain: 0.46, length: 1.7 },
    { type: 'sine', from: 1444, gain: 0.14, length: 0.9 },
    { type: 'sine', from: 2826, gain: 0.05, length: 0.45 },
  ],
  drop: [{ type: 'sine', from: 880, to: 294, gain: 0.6, length: 0.28, attack: 0.006 }],
};

let shared: AudioContext | null = null;

function playPartial(ctx: AudioContext, out: AudioNode, p: Partial, start: number): void {
  const begin = start + (p.at ?? 0);
  const peak = begin + (p.attack ?? 0.008);
  const end = begin + p.length;
  const tone = ctx.createOscillator();
  const envelope = ctx.createGain();
  tone.type = p.type;
  tone.frequency.setValueAtTime(p.from, begin);
  if (p.to) tone.frequency.exponentialRampToValueAtTime(p.to, end);
  envelope.gain.setValueAtTime(0, begin);
  envelope.gain.linearRampToValueAtTime(p.gain, peak);
  envelope.gain.exponentialRampToValueAtTime(0.0005, end);
  envelope.gain.linearRampToValueAtTime(0, end + 0.02);
  tone.connect(envelope).connect(out);
  tone.start(begin);
  tone.stop(end + 0.03);
}

/** Plays one cue. `master` is the overall volume, 0 to 1; the cue's own volume is applied on top. */
export async function playCue(cue: Pick<Cue, 'voice' | 'volume'>, master: number): Promise<void> {
  shared ??= new AudioContext();
  if (shared.state !== 'running') await shared.resume();
  const out = shared.createGain();
  // Squared, because loudness is not heard in a straight line.
  out.gain.value = (cue.volume * master) ** 2 * 0.8;
  out.connect(shared.destination);
  const start = shared.currentTime + 0.02;
  for (const partial of VOICE_PARTIALS[cue.voice]) playPartial(shared, out, partial, start);
}
