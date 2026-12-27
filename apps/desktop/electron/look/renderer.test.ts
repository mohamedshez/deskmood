import { readdirSync, utimesSync } from 'node:fs';
import { BUILT_IN_LOOKS, type Look, type RenderRequest } from '@deskmood/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tempFolder } from '../testing/folder';
import { pngOf } from '../testing/system';
import { Drawings, pngSize } from './drawings';
import { Renderer } from './renderer';

const [look] = BUILT_IN_LOOKS as [Look, ...Look[]];
const size = { width: 100, height: 50 };

function setUp() {
  const asked: RenderRequest[] = [];
  const renderer = new Renderer((request) => asked.push(request));
  return { renderer, asked };
}

describe('Renderer', () => {
  afterEach(() => void vi.useRealTimers());

  it('matches answers to questions in any order', async () => {
    const { renderer, asked } = setUp();
    renderer.interfaceReady();
    const one = renderer.render(look, size);
    const two = renderer.render(look, { width: 20, height: 10 });
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    renderer.finish('unknown', pngOf(1, 1));
    renderer.finish(asked[1]?.id ?? '', pngOf(20, 10));
    renderer.finish(asked[0]?.id ?? '', pngOf(100, 50));
    expect(pngSize(await one)).toEqual(size);
    expect(pngSize(await two)).toEqual({ width: 20, height: 10 });
  });

  it.each([
    ['nothing', null],
    ['something else', new Uint8Array([1, 2, 3])],
    ['the wrong size', pngOf(99, 50)],
  ])('refuses %s as a drawing', async (_, bytes) => {
    const { renderer, asked } = setUp();
    renderer.interfaceReady();
    const drawing = renderer.render(look, size);
    drawing.catch(() => undefined);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    renderer.finish(asked[0]?.id ?? '', bytes);
    await expect(drawing).rejects.toThrow('could not be drawn');
  });

  it('gives up when the interface never starts or never answers', async () => {
    vi.useFakeTimers();
    const { renderer } = setUp();
    const early = expect(renderer.render(look, size)).rejects.toThrow('did not start');
    await vi.advanceTimersByTimeAsync(10_000);
    await early;
    renderer.interfaceReady();
    const silent = expect(renderer.render(look, size)).rejects.toThrow('took too long');
    await vi.advanceTimersByTimeAsync(20_000);
    await silent;
  });
});

it('keeps the last five drawings and any still on a screen', () => {
  const drawings = new Drawings(tempFolder());
  const files = Array.from({ length: 8 }, (_, index) => {
    const file = drawings.save(pngOf(1, 1));
    utimesSync(file, index + 1, index + 1);
    return file;
  });
  drawings.prune([files[0] ?? '']);
  expect(readdirSync(drawings.folder)).toHaveLength(6);
  drawings.prune([]);
  expect(readdirSync(drawings.folder)).toHaveLength(5);
});
