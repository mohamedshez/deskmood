import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { defaultSettings, findLook } from '@deskmood/core';
import { LivePreview } from './live-preview';

/** There is no page to press in, so the chosen sample is set from here. */
const chosen = vi.hoisted(() => ({ sample: 'panel' }));
vi.mock('react', async (original) => ({ ...(await original<typeof import('react')>()), useState: () => [chosen.sample, () => {}] }));
vi.mock('./look-canvas', () => ({ LookCanvas: () => null }));
vi.mock('../lib/app', () => ({ useAppState: () => ({ settings: defaultSettings() }), useNow: () => 0, useHistory: () => [] }));

test.each([
  ['panel', 'Change the look'],
  ['widgets', 'Processor'],
  ['reminder', 'Example'],
])('the %s sample is shown, and the name of the look stays the heading', (sample, text) => {
  chosen.sample = sample;
  const html = renderToStaticMarkup(
    <LivePreview look={findLook('marshal', [])!} nameAs="h1">
      Change the look
    </LivePreview>,
  );
  expect(html.match(/<h1[^>]*>Marshal<\/h1>/g)).toHaveLength(1);
  for (const other of ['Change the look', 'Processor', 'Example']) expect(html.includes(other)).toBe(other === text);
});
