'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { DownloadId } from '@deskmood/core';
import type { TallyEvent, Totals } from '../lib/tally';
import { pillClass } from './ui/pill';

const ADDRESS = '/api/tally/';
const GIVEN = 'deskmood-thumbs-up';

/** null: still asking. 'unavailable': there are no numbers to show. */
type State = Totals | 'unavailable' | null;

/** Answers can arrive out of order. The totals only grow, so the larger number is the newer one. */
const newer = (now: State, { downloads, thumbs }: Totals): Totals =>
  now && now !== 'unavailable'
    ? { downloads: Math.max(now.downloads, downloads), thumbs: Math.max(now.thumbs, thumbs) }
    : { downloads, thumbs };

type TallyContextValue = {
  state: State;
  given: boolean;
  /** The last thumbs-up did not reach the website. */
  missed: boolean;
  load: () => void;
  countDownload: (system: DownloadId) => void;
  giveThumb: () => void;
};

const TallyContext = createContext<TallyContextValue | null>(null);

async function ask(init?: RequestInit): Promise<Totals> {
  const answer = await fetch(ADDRESS, { ...init, signal: AbortSignal.timeout(12_000) });
  if (!answer.ok) throw new Error(`The tally answered ${answer.status}`);
  return (await answer.json()) as Totals;
}

/** keepalive: it is still sent if the page closes. */
const send = (event: TallyEvent) =>
  ask({ method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event) });

let givenHere = false;
const listeners = new Set<() => void>();

function readGiven(): boolean {
  try {
    return givenHere || localStorage.getItem(GIVEN) === 'yes';
  } catch {
    return givenHere;
  }
}

function rememberGiven() {
  givenHere = true;
  try {
    localStorage.setItem(GIVEN, 'yes');
  } catch {
    // Storage is blocked: remembered until the page closes.
  }
  listeners.forEach((changed) => changed());
}

function subscribeGiven(changed: () => void) {
  listeners.add(changed);
  addEventListener('storage', changed);
  return () => {
    listeners.delete(changed);
    removeEventListener('storage', changed);
  };
}

const downloadWords = (times: number) => {
  if (times === 0) return 'No downloads yet';
  return `Downloaded ${times === 1 ? 'once' : `${times.toLocaleString('en-GB')} times`} from this website`;
};

export function TallyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(null);
  const [missed, setMissed] = useState(false);
  const [said, setSaid] = useState('');
  const given = useSyncExternalStore(subscribeGiven, readGiven, () => false);
  const asked = useRef(false);
  const counted = useRef(new Set<DownloadId>());
  const giving = useRef(false);

  const load = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    ask().then(
      (totals) => setState((now) => newer(now, totals)),
      () => setState((now) => now ?? 'unavailable'),
    );
  }, []);

  const countDownload = useCallback((system: DownloadId) => {
    // Pressing again is usually a second try at the same download.
    if (counted.current.has(system)) return;
    counted.current.add(system);
    send({ event: 'download', system }).then(
      (totals) => {
        setState((now) => newer(now, totals));
        setSaid(`${downloadWords(totals.downloads)}.`);
      },
      () => counted.current.delete(system),
    );
  }, []);

  const giveThumb = useCallback(() => {
    if (giving.current || readGiven()) return;
    giving.current = true;
    setMissed(false);
    send({ event: 'thumbs-up' })
      .then(
        (totals) => {
          rememberGiven();
          setState((now) => newer(now, totals));
          setSaid('Your thumbs-up is counted. Thank you.');
        },
        () => {
          setMissed(true);
          setSaid('Your thumbs-up was not counted. Please try again.');
        },
      )
      .finally(() => {
        giving.current = false;
      });
  }, []);

  const value = useMemo(
    () => ({ state, given, missed, load, countDownload, giveThumb }),
    [state, given, missed, load, countDownload, giveThumb],
  );

  return (
    <TallyContext value={value}>
      {children}
      <p role="status" className="sr-only">
        {said}
      </p>
    </TallyContext>
  );
}

function useTallyContext(): TallyContextValue {
  const value = useContext(TallyContext);
  if (!value) throw new Error('useTally needs a TallyProvider above it');
  return value;
}

/** Asks for the numbers once, and only on pages that show them. */
function useNumbers(): TallyContextValue {
  const value = useTallyContext();
  const { load } = value;
  useEffect(load, [load]);
  return value;
}

/** The numbers are null while they load and when they cannot be read. Using this does not ask for them. */
export function useTally() {
  const { state, countDownload } = useTallyContext();
  const { downloads, thumbs } = state && state !== 'unavailable' ? state : { downloads: null, thumbs: null };
  return { downloads, thumbs, countDownload };
}

/** A number that rises softly into place when it changes, but not when it first appears. */
function Changing({ value, children }: { value: number; children: ReactNode }) {
  const element = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    element.current?.animate([{ opacity: 0, translate: '0 0.5em' }, { opacity: 1, translate: '0 0' }], {
      duration: 500,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    });
  }, [value]);
  return (
    <span ref={element} className="inline-block tabular-nums">
      {children}
    </span>
  );
}

/** Its line is kept free while the numbers load, and given back if there are none. */
export function DownloadCount({ className = '' }: { className?: string }) {
  const { state } = useNumbers();
  if (state === 'unavailable') return null;
  return (
    <p className={`text-small text-muted ${className}`}>
      {state ? <Changing value={state.downloads}>{downloadWords(state.downloads)}</Changing> : <>&nbsp;</>}
    </p>
  );
}

export function ThumbsUp({ className = '' }: { className?: string }) {
  const { state, given, missed, giveThumb } = useNumbers();
  if (state === 'unavailable') return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${state ? '' : 'invisible'} ${className}`}>
      <button
        type="button"
        aria-pressed={given}
        aria-disabled={given || undefined}
        onClick={giveThumb}
        className={`${pillClass({ kind: 'outlined' })} aria-disabled:cursor-default aria-pressed:border-ink`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round">
          <path d="M3.5 10.5h3.75v9.75H3.5z" fill={given ? 'currentColor' : 'none'} />
          <path
            d="M10 10.5 13.25 3.75c1.5 0 2.5 1.1 2.5 2.5V9.5h3.4c1.1 0 1.9 1 1.7 2.05l-1.25 7.1a1.95 1.95 0 0 1-1.95 1.6H10z"
            fill={given ? 'currentColor' : 'none'}
          />
        </svg>
        Thumbs up
        {state && state.thumbs > 0 && <Changing value={state.thumbs}>{state.thumbs.toLocaleString('en-GB')}</Changing>}
      </button>
      {missed && !given && <span className="text-small text-muted">Not counted. Please try again.</span>}
    </span>
  );
}
