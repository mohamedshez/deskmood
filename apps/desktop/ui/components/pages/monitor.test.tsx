import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { defaultSettings, type Platform, type Snapshot } from '@deskmood/core';
import { exampleHardware, type Hardware } from '../../lib/preview-hardware';
import { Monitor } from './monitor';

const page = vi.hoisted(() => ({ history: [] as unknown[], platform: 'windows' }));

vi.mock('../../lib/app', () => ({
  useHistory: () => page.history,
  useAppState: () => ({ platform: page.platform, settings: defaultSettings() }),
}));

/** Twenty readings on one example computer. */
function draw(kind: Hardware, platform: Platform = 'windows', readings = 20, more: Partial<Snapshot> = {}): string {
  page.platform = platform;
  page.history = Array.from({ length: readings }, (_, i): Snapshot => ({
    at: i * 2000,
    ...exampleHardware(kind, platform, (_speed, low, high) => low + ((high - low) * (i % 5)) / 4),
    memory: { usedBytes: 8e9, totalBytes: 32e9 },
    disks: [],
    network: { downBytesPerSecond: null, upBytesPerSecond: null },
    battery: null,
    uptimeSeconds: 60,
    ...more,
  }));
  return renderToStaticMarkup(<Monitor />);
}
const count = (html: string, text: string) => html.split(text).length - 1;

test('a mixed Intel processor and both of its graphics are shown by name', () => {
  const html = draw('intel');
  for (const text of ['13th Gen Intel Core i7-13700K', '16: 8 performance and 8 efficiency', 'Intel UHD Graphics 770', 'NVIDIA GeForce RTX 4070', 'Separate card', 'Lowest 2.10 GHz, highest 5.10 GHz'])
    expect(html).toContain(text);
  expect(count(html, 'Windows gives the processor temperature only')).toBe(1);
});

test('the table has every figure of every card', () => {
  const html = draw('intel');
  for (const title of ['Processor load', 'Processor speed', 'Graphics 1 load', 'Graphics 2 temperature', 'Graphics 2 fan'])
    expect(html).toContain(`>${title}</th>`);
  expect(html).not.toContain('>Processor temperature</th>');
  expect(draw('intel', 'macos')).toContain('>Processor temperature</th>');
});

test('128 threads all have a cell and a row', () => {
  const html = draw('many');
  expect(html).toContain('max="128"');
  expect(html).toContain('>128</th>');
});

test('a virtual machine gets a short explanation and no invented figures', () => {
  const html = draw('virtual');
  expect(html).toContain('Microsoft Hyper-V Video');
  expect(count(html, 'This computer does not report')).toBe(2);
  expect(html).not.toMatch(/>0(%|\.00 GHz| °C| rpm)</);
  expect(html).not.toContain('Load of each thread');
});

test('nothing is called missing before there was time to read it', () => {
  const html = draw('virtual', 'windows', 2);
  expect(html).toContain('Some figures are still being read.');
  expect(html).not.toContain('This computer does not report');
});

test('an empty list of graphics cards is called missing only after there was time to read it', () => {
  const graphics = (readings: number) => draw('intel', 'windows', readings, { gpus: [] }).split('>Graphics</h2>')[1]?.split('</section>')[0];
  expect(graphics(1)).toContain('Some figures are still being read.');
  expect(graphics(1)).not.toContain('Not reported by this computer');
  expect(graphics(20)).toContain('Not reported by this computer');
});

test('new readings are not announced', () => {
  expect(draw('amd')).not.toMatch(/aria-live|role="(status|alert|log)"/);
});
