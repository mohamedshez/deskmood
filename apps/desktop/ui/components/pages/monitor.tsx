'use client';

import type { ReactNode } from 'react';
import type { Graphics, Snapshot } from '@deskmood/core';
import { useAppState, useHistory } from '../../lib/app';
import { NOT_REPORTED, clock, diskSize, duration, memorySize, percent, rate } from '../../lib/format';
import {
  cardReader,
  degrees,
  graphicsFacts,
  graphicsGaps,
  hardwareName,
  known,
  processorFacts,
  processorGaps,
  range,
  rangeText,
  settled,
  speed,
  turns,
  type Fact,
  type Read,
} from '../../lib/hardware';
import { niceMax } from '../../lib/history';
import { PageTitle, Section } from '../controls';
import { HistoryChart } from '../history-chart';
import { ThreadGrid } from '../thread-grid';

const down = (s: Snapshot) => s.network.downBytesPerSecond;
const up = (s: Snapshot) => s.network.upBytesPerSecond;

export function Monitor() {
  const history = useHistory();
  const now = history.at(-1);
  if (!now) {
    return (
      <div className="page">
        <PageTitle>Monitor</PageTitle>
        <p className="text-muted">Waiting for the first reading.</p>
      </div>
    );
  }

  const busiest = Math.max(0, ...history.flatMap((s) => [down(s) ?? 0, up(s) ?? 0]));
  const networkMax = niceMax(busiest, 100_000);
  const memoryTotal = now.memory.totalBytes;

  return (
    <div className="page">
      <PageTitle note="The last two minutes, with the lowest and highest in that time. Nothing here is written to disk or sent anywhere.">
        Monitor
      </PageTitle>
      <ProcessorPart history={history} />
      {now.gpus.length === 0 && (
        <Part title="Graphics" facts={[]}>
          <p>{settled(history) ? NOT_REPORTED : STILL_READING}</p>
        </Part>
      )}
      {now.gpus.map((gpu, i) => (
        <GraphicsPart key={i} title={cardTitle(now.gpus, i)} model={gpu.model} history={history} card={cardReader(now.gpus, i)} />
      ))}
      <div className="grid gap-x-12 gap-y-10 border-t border-line pt-7 pb-12 sm:grid-cols-2 sm:[&>:first-child]:col-span-2">
        <HistoryChart
          title="Memory"
          detail={`${memorySize(memoryTotal)} in total. ${rangeText(history, (s) => s.memory.usedBytes, memorySize) ?? ''}`}
          read={(s) => s.memory.usedBytes}
          max={memoryTotal}
          show={memorySize}
        />
        <HistoryChart title="Download" detail="All network connections" read={down} max={networkMax} show={rate} />
        <HistoryChart title="Upload" detail="Same scale as download" read={up} max={networkMax} show={rate} />
      </div>

      <Section title="Disks">
        <Disks disks={now.disks} />
      </Section>
      <Section title="Battery">
        {now.battery ? (
          <p>
            <span className="font-semibold tabular-nums">{percent(now.battery.percent)}</span>,{' '}
            {now.battery.charging ? 'charging' : now.battery.onBattery ? 'running on battery' : 'plugged in, not charging'}
          </p>
        ) : (
          <p>{NOT_REPORTED}</p>
        )}
      </Section>
      <Section title="Running for">
        <p className="tabular-nums">{duration(now.uptimeSeconds)}</p>
      </Section>
      <Section title="As a table" note="One reading every ten seconds.">
        <Figures history={history} />
      </Section>
    </div>
  );
}

const cardTitle = (gpus: readonly Graphics[], i: number) => (gpus.length > 1 ? `Graphics ${i + 1}` : 'Graphics');

type PartProps = { title: string; name?: string; facts: Fact[]; gaps?: string | null; chart?: ReactNode; children?: ReactNode };

/** One piece of hardware: its name, what it is, and what it is doing. */
function Part({ title, name, facts, gaps, chart, children }: PartProps) {
  return (
    <section className="space-y-6 border-t border-line py-7">
      <div>
        <h2 className="text-lead font-bold">{title}</h2>
        {name && <p>{name}</p>}
      </div>
      <div className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
        {chart}
        {facts.length > 0 && (
          <dl className="grid content-start gap-y-2">
            {facts.map((f) => (
              <div key={f.label} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4">
                <dt className="text-muted">{f.label}</dt>
                <dd className="tabular-nums">
                  <span className="font-semibold">{f.value}</span>
                  {f.range && <span className="block text-small text-muted">{f.range}</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {children}
      {gaps && <p className="max-w-[65ch] text-small text-muted">{gaps}</p>}
    </section>
  );
}

const STILL_READING = 'Some figures are still being read.';

function LoadChart({ title, history, read }: { title: string; history: readonly Snapshot[]; read: Read }) {
  const detail = rangeText(history, read, percent);
  return detail ? <HistoryChart title={title} level={3} detail={detail} read={read} max={100} show={percent} /> : null;
}

function ProcessorPart({ history }: { history: readonly Snapshot[] }) {
  const { platform } = useAppState();
  const cpu = known(history.map((s) => s.cpu));
  if (!cpu) return null;
  const gaps = processorGaps(cpu, platform);
  return (
    <Part
      title="Processor"
      name={hardwareName(cpu.model, 'A processor without a name')}
      facts={processorFacts(history)}
      gaps={gaps && !settled(history) ? STILL_READING : gaps}
      chart={<LoadChart title="Processor load" history={history} read={(s) => s.cpu.percent} />}
    >
      <ThreadGrid percents={history.at(-1)?.cpu.threadPercents ?? []} />
    </Part>
  );
}

type Card = (s: Snapshot) => Graphics | undefined;

function GraphicsPart({ title, model, history, card }: { title: string; model: string; history: readonly Snapshot[]; card: Card }) {
  const gpu = known(history.map(card).filter((g) => g !== undefined));
  const gaps = gpu ? graphicsGaps(gpu) : null;
  return (
    <Part
      title={title}
      name={hardwareName(model, 'A graphics card without a name')}
      facts={graphicsFacts(history, card)}
      gaps={gaps && !settled(history) ? STILL_READING : gaps}
      chart={<LoadChart title={`${title} load`} history={history} read={(s) => card(s)?.percent ?? null} />}
    />
  );
}

function Disks({ disks }: { disks: Snapshot['disks'] }) {
  const { platform } = useAppState();
  if (disks.length === 0) return <p>{NOT_REPORTED}</p>;
  return (
    <ul className="space-y-4">
      {disks.map((d) => (
        <li key={d.name}>
          <p className="flex flex-wrap justify-between gap-x-4 tabular-nums">
            <span className="font-semibold">{d.name}</span>
            <span>
              {diskSize(d.usedBytes, platform)} of {diskSize(d.totalBytes, platform)} used
            </span>
          </p>
          <div aria-hidden className="mt-1.5 h-2 bg-line">
            <div className="h-full bg-accent" style={{ width: percent((d.usedBytes / d.totalBytes) * 100) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

type Column = { title: string; read: Read; show: (v: number) => string };

/** Every figure that was reported at least once. The load and the memory are always there. */
function columns(history: readonly Snapshot[]): Column[] {
  const gpus = history.at(-1)?.gpus ?? [];
  const some = (list: Column[]) => list.filter((c) => range(history, c.read) !== null);
  return [
    { title: 'Processor load', read: (s) => s.cpu.percent, show: percent },
    ...some([
      { title: 'Processor speed', read: (s) => s.cpu.mhz, show: speed },
      { title: 'Processor temperature', read: (s) => s.cpu.temperature, show: degrees },
    ]),
    { title: 'Memory', read: (s) => s.memory.usedBytes, show: memorySize },
    ...gpus.flatMap((_, i) => {
      const card = cardReader(gpus, i);
      const title = cardTitle(gpus, i);
      return [
        { title: `${title} load`, read: (s: Snapshot) => card(s)?.percent ?? null, show: percent },
        ...some([
          { title: `${title} memory in use`, read: (s) => card(s)?.memoryUsedBytes ?? null, show: memorySize },
          { title: `${title} temperature`, read: (s) => card(s)?.temperature ?? null, show: degrees },
          { title: `${title} fan`, read: (s) => card(s)?.fanRpm ?? null, show: turns },
        ]),
      ];
    }),
    { title: 'Download', read: down, show: rate },
    { title: 'Upload', read: up, show: rate },
  ];
}

const figure = (value: number | null, show: (v: number) => string) => (value === null ? 'Not reported' : show(value));

function Table({ label, head, rows }: { label: string; head: string[]; rows: { key: number; cells: string[] }[] }) {
  return (
    <details>
      <summary className="font-semibold underline underline-offset-4">{label}</summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-small tabular-nums">
          <thead className="align-bottom text-muted">
            <tr>
              {head.map((h) => (
                <th key={h} scope="col" className="min-w-20 py-1.5 pr-4 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, cells: [first, ...rest] }) => (
              <tr key={key} className="border-t border-line">
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {first}
                </th>
                {rest.map((cell, i) => (
                  <td key={i} className="pr-4 whitespace-nowrap">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Figures({ history }: { history: readonly Snapshot[] }) {
  const { settings } = useAppState();
  const rows: Snapshot[] = [];
  for (const s of history.toReversed()) if ((rows.at(-1)?.at ?? Infinity) - s.at >= 10_000) rows.push(s);
  const time = (at: number) => `${clock(new Date(at), settings.clock24h).time}:${String(new Date(at).getSeconds()).padStart(2, '0')}`;
  const shown = columns(history);
  const threads = history.at(-1)?.cpu.threadPercents ?? [];

  return (
    <>
      <Table
        label="Show the figures"
        head={['Time', ...shown.map((c) => c.title)]}
        rows={rows.map((s) => ({ key: s.at, cells: [time(s.at), ...shown.map((c) => figure(c.read(s), c.show))] }))}
      />
      {threads.length > 0 && (
        <Table
          label="Show each thread"
          head={['Thread', 'Now', 'Lowest', 'Highest']}
          rows={threads.map((load, i) => {
            const found = range(history, (s) => s.cpu.threadPercents[i] ?? null);
            return { key: i, cells: [`${i + 1}`, percent(load), figure(found?.lowest ?? null, percent), figure(found?.highest ?? null, percent)] };
          })}
        />
      )}
    </>
  );
}
