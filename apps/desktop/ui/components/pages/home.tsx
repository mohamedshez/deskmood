'use client';

import { BUILT_IN_LOOKS, allLooks, type Capability, type Look, type Settings, type Snapshot } from '@deskmood/core';
import { useAppState, useHistory } from '../../lib/app';
import { NOT_REPORTED, fileName, memorySize, percent } from '../../lib/format';
import { graphicsPercent } from '../../lib/hardware';
import { Cards, Section } from '../controls';
import { LivePreview } from '../live-preview';
import { LookTile } from '../look-tile';

export function Home() {
  const { settings, currentLook, effects, original, capabilities, osName } = useAppState();
  const latest = useHistory().at(-1);
  const favourites = allLooks(settings.customLooks).filter((l) => settings.favourites.includes(l.id));

  return (
    <div className="page space-y-4">
      {currentLook ? (
        <LivePreview look={currentLook} nameAs="h1">
          <p className="mt-2 break-words text-muted">{lookNote(settings, currentLook.id === effects.lookId)}</p>
          <a
            href="#looks"
            className="mt-4 inline-flex min-h-9 items-center rounded-control bg-accent px-3.5 py-1.5 font-semibold text-accent-ink hover:opacity-90"
          >
            Change the look
          </a>
        </LivePreview>
      ) : (
        <Invitation untouched={original === null && settings.picture === null} />
      )}
      <Cards>
        <div className="grid min-w-0 gap-4">
          {latest && <LiveFigures now={latest} />}
          {currentLook && (
            <Section title="Favourites">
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
            </Section>
          )}
        </div>
        <Section title="What works on this computer" note={osName}>
          <Capabilities list={capabilities} />
        </Section>
      </Cards>
    </div>
  );
}

/** A look chosen by a rule covers your own picture, unless looks may not change the wallpaper. */
function lookNote({ picture, apply }: Settings, byRule: boolean): string {
  if (!picture || (byRule && apply.wallpaper)) return byRule ? 'Chosen by a rule' : 'On your desktop now';
  return `${byRule ? 'Chosen by a rule. ' : ''}Colours only. The wallpaper is your picture, ${fileName(picture)}.`;
}

/** Shown while no look is applied. `untouched` means that nothing on the desktop was ever changed, or that it was put back. */
function Invitation({ untouched }: { untouched: boolean }) {
  return (
    <div className="rounded-card border border-line bg-card p-6">
      <h1 className="display text-[clamp(1.75rem,4vw,2.75rem)] leading-none">{untouched ? 'Pick your first look' : 'Pick a look'}</h1>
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
  const { usedBytes, totalBytes } = now.memory;
  const figures: { label: string; value: string | null; of?: string; part: number | null }[] = [
    { label: 'Processor', value: now.cpu.percent === null ? null : percent(now.cpu.percent), part: now.cpu.percent },
    { label: 'Memory', value: memorySize(usedBytes), of: `of ${memorySize(totalBytes)}`, part: (usedBytes / totalBytes) * 100 },
    { label: 'Graphics', value: graphics === null ? null : percent(graphics), part: graphics },
  ];
  if (now.battery) {
    const { percent: charge, charging } = now.battery;
    figures.push({ label: 'Battery', value: percent(charge), of: charging ? 'charging' : '', part: charge });
  }
  return (
    <Section title="Right now">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
        {figures.map((f) => (
          <div key={f.label}>
            <dt className="text-small text-muted">{f.label}</dt>
            {f.value === null ? (
              <dd className="mt-1 text-small">{NOT_REPORTED}</dd>
            ) : (
              <dd className="text-figure font-semibold tabular-nums">
                {f.value} {f.of && <span className="text-small font-normal text-muted">{f.of}</span>}
                {f.part !== null && (
                  <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full bg-accent" style={{ width: percent(f.part) }} />
                  </span>
                )}
              </dd>
            )}
          </div>
        ))}
      </dl>
      <a href="#monitor" className="inline-block font-semibold underline underline-offset-4">
        Open Monitor
      </a>
    </Section>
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
        <li key={c.id} className="border-t border-line py-2 last:pb-0">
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
