'use client';

import { BUILT_IN_LOOKS, allLooks, type Capability, type Look, type Settings, type Snapshot } from '@deskmood/core';
import { useAppState, useHistory } from '../../lib/app';
import { fileName, memorySize, percent } from '../../lib/format';
import { graphicsPercent } from '../../lib/hardware';
import { LookCanvas } from '../look-canvas';
import { LookTile } from '../look-tile';

export function Home() {
  const { settings, currentLook, effects, original, capabilities, osName } = useAppState();
  const latest = useHistory().at(-1);
  const favourites = allLooks(settings.customLooks).filter((l) => settings.favourites.includes(l.id));

  return (
    <>
      {currentLook ? (
        <Hero look={currentLook} note={lookNote(settings, currentLook.id === effects.lookId)} />
      ) : (
        <Invitation untouched={original === null && settings.picture === null} />
      )}
      <div className="grid gap-x-14 gap-y-10 px-8 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-10">
          {latest && <LiveFigures now={latest} />}
          {currentLook && (
            <section>
              <h2 className="mb-3 text-lead font-bold">Favourites</h2>
              {favourites.length ? (
                <LookRow looks={favourites} />
              ) : (
                <p className="text-muted">
                  None yet. Press the star beside a look in{' '}
                  <a href="#looks" className="text-ink underline underline-offset-2">
                    Looks
                  </a>{' '}
                  to keep it here.
                </p>
              )}
            </section>
          )}
        </div>
        <section>
          <h2 className="text-lead font-bold">What works on this computer</h2>
          <p className="mb-3 text-small text-muted">{osName}</p>
          <Capabilities list={capabilities} />
        </section>
      </div>
    </>
  );
}

/** A look chosen by a rule covers your own picture, unless looks may not change the wallpaper. */
function lookNote({ picture, apply }: Settings, byRule: boolean): string {
  if (!picture || (byRule && apply.wallpaper)) return byRule ? 'Chosen by a rule' : 'On your desktop now';
  return `${byRule ? 'Chosen by a rule. ' : ''}Colours only. The wallpaper is your picture, ${fileName(picture)}.`;
}

/** The one large painted surface. The name sits in a square notch cut from its corner. */
function Hero({ look, note }: { look: Look; note: string }) {
  return (
    <div className="relative">
      <LookCanvas look={look} wipe className="h-[clamp(14rem,46vh,30rem)] w-full" />
      <div className="absolute bottom-10 left-0 max-w-[85%] bg-paper pt-5 pr-8 pl-8">
        <h1 className="display text-[clamp(2.25rem,5.4vw,4.25rem)] leading-[0.95] break-words">{look.name}</h1>
      </div>
      <div className="flex min-h-10 items-end justify-between gap-4 px-8 pt-3 text-muted">
        <p className="min-w-0 break-words">{note}</p>
        <a href="#looks" className="flex-none font-semibold text-ink underline underline-offset-4">
          Change the look
        </a>
      </div>
    </div>
  );
}

/** Shown while no look is applied. `untouched` means that nothing on the desktop was ever changed, or that it was put back. */
function Invitation({ untouched }: { untouched: boolean }) {
  return (
    <div className="page">
      <h1 className="display text-[clamp(2.25rem,5.4vw,4.25rem)] leading-[0.95]">{untouched ? 'Pick your first look' : 'Pick a look'}</h1>
      <p className="mt-3 mb-6 max-w-[60ch] text-muted">
        {untouched
          ? 'Your desktop is still your own. Press a look to apply it. The wallpaper you have now is recorded first, so you can put it back.'
          : 'No look is applied. Press one to apply it.'}
      </p>
      <LookRow looks={BUILT_IN_LOOKS.slice(0, 4)} />
      <p className="mt-3">
        <a href="#looks" className="font-semibold underline underline-offset-4">
          See all looks
        </a>
      </p>
    </div>
  );
}

const LookRow = ({ looks }: { looks: readonly Look[] }) => (
  <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-3">
    {looks.map((look) => (
      <LookTile key={look.id} look={look} />
    ))}
  </ul>
);

function LiveFigures({ now }: { now: Snapshot }) {
  const graphics = graphicsPercent(now);
  const figures = [
    { label: 'Processor', value: now.cpu.percent === null ? null : percent(now.cpu.percent) },
    { label: 'Memory', value: memorySize(now.memory.usedBytes), of: `of ${memorySize(now.memory.totalBytes)}` },
    { label: 'Graphics', value: graphics === null ? null : percent(graphics) },
    ...(now.battery ? [{ label: 'Battery', value: percent(now.battery.percent), of: now.battery.charging ? 'charging' : '' }] : []),
  ];
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-lead font-bold">Right now</h2>
        <a href="#monitor" className="underline underline-offset-4">
          Open Monitor
        </a>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 lg:grid-cols-2">
        {figures.map((f) => (
          <div key={f.label}>
            <dt className="text-small text-muted">{f.label}</dt>
            {f.value === null ? (
              <dd className="mt-1 text-small">Not reported by this computer</dd>
            ) : (
              <dd className="text-figure font-semibold tabular-nums">
                {f.value} {f.of && <span className="block text-small font-normal text-muted">{f.of}</span>}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}

const STATE = {
  ready: { text: 'Works', colour: 'text-good' },
  limited: { text: 'Partly', colour: 'text-warn' },
  unavailable: { text: 'No', colour: 'text-bad' },
} as const;

function Capabilities({ list }: { list: Capability[] }) {
  return (
    <ul>
      {list.map((c) => (
        <li key={c.id} className="border-t border-line py-2">
          <p className="flex justify-between gap-3">
            <span className="font-semibold">{c.label}</span>
            <span className={`text-small font-semibold ${STATE[c.state].colour}`}>{STATE[c.state].text}</span>
          </p>
          <p className="text-small text-muted">{c.detail}</p>
        </li>
      ))}
    </ul>
  );
}
