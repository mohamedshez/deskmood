'use client';

import type { Snapshot } from '@deskmood/core';
import { useAppState, useHistory } from '../../lib/app';
import { NOT_REPORTED, clock, diskSize, duration, memorySize, percent, rate } from '../../lib/format';
import { niceMax } from '../../lib/history';
import { PageTitle, Section } from '../controls';
import { HistoryChart } from '../history-chart';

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
      <PageTitle note="The last two minutes. Nothing here is written to disk or sent anywhere.">Monitor</PageTitle>
      <div className="mb-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 sm:[&>:first-child:nth-last-child(odd)]:col-span-2">
        <HistoryChart
          title="Processor"
          detail={joined(now.cpu.model, `${now.cpu.cores} cores`, temperature(now.cpu.temperature))}
          read={(s) => s.cpu.percent}
          max={100}
          show={percent}
        />
        <HistoryChart
          title="Memory"
          detail={`${memorySize(memoryTotal)} in total`}
          read={(s) => s.memory.usedBytes}
          max={memoryTotal}
          show={memorySize}
        />
        {now.gpus.length === 0 && <HistoryChart title="Graphics" read={() => null} max={100} show={percent} />}
        {now.gpus.map((gpu, i) => (
          <HistoryChart
            key={i}
            title={now.gpus.length > 1 ? `Graphics ${i + 1}` : 'Graphics'}
            detail={joined(gpu.model, temperature(gpu.temperature))}
            read={(s) => s.gpus[i]?.percent ?? null}
            max={100}
            show={percent}
          />
        ))}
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
      <Section title="Temperatures">
        <p>
          Processor: {temperature(now.cpu.temperature) ?? NOT_REPORTED}
          <br />
          Graphics: {temperature(now.gpus.find((g) => g.temperature !== null)?.temperature ?? null) ?? NOT_REPORTED}
        </p>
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

const temperature = (degrees: number | null) => (degrees === null ? null : `${Math.round(degrees)} °C`);
const joined = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ');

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

function Figures({ history }: { history: readonly Snapshot[] }) {
  const { settings } = useAppState();
  const rows: Snapshot[] = [];
  for (const s of history.toReversed()) if ((rows.at(-1)?.at ?? Infinity) - s.at >= 10_000) rows.push(s);
  const show = (value: number | null | undefined, text: (v: number) => string) => (value == null ? 'Not reported' : text(value));
  const time = (at: number) => `${clock(new Date(at), settings.clock24h).time}:${String(new Date(at).getSeconds()).padStart(2, '0')}`;

  return (
    <details>
      <summary className="font-semibold underline underline-offset-4">Show the figures</summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-small tabular-nums">
          <thead className="text-muted">
            <tr>
              {['Time', 'Processor', 'Memory', 'Graphics', 'Download', 'Upload'].map((h) => (
                <th key={h} scope="col" className="py-1.5 pr-4 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.at} className="border-t border-line">
                <td className="py-1.5 pr-4">{time(s.at)}</td>
                <td className="pr-4">{show(s.cpu.percent, percent)}</td>
                <td className="pr-4">{memorySize(s.memory.usedBytes)}</td>
                <td className="pr-4">{show(s.gpus[0]?.percent, percent)}</td>
                <td className="pr-4">{show(down(s), rate)}</td>
                <td>{show(up(s), rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
