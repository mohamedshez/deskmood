import { readFileSync } from 'node:fs';
import { GALLERY } from '@deskmood/core';
import sharp from 'sharp';
import { expect, test } from 'vitest';

test.each(GALLERY)('ships the same $name preview on both surfaces and a full JPEG', async ({ id }) => {
  const read = (file: string) => readFileSync(new URL(file, import.meta.url));
  const image = read(`../../web/public/gallery/${id}.jpg`);
  expect(image.readUInt16BE(0)).toBe(0xffd8);
  const { width, height } = await sharp(image).metadata();
  expect(width).toBeGreaterThanOrEqual(3840);
  expect(height).toBeGreaterThanOrEqual(2160);
  const preview = read(`../ui/public/preview/${id}.jpg`);
  expect(await sharp(preview).metadata()).toMatchObject({ width: 960, height: 540 });
  expect(preview.equals(read(`../../web/public/preview/${id}.jpg`))).toBe(true);
  expect(preview.length).toBeLessThan(image.length);
});

test('offers twelve distinct wallpapers in each category', () => {
  expect(new Set(GALLERY.map(({ id }) => id)).size).toBe(60);
  for (const category of ['Gaming', 'Nature', 'Space', 'Material', 'Adventure']) {
    expect(GALLERY.filter((item) => item.category === category)).toHaveLength(12);
  }
});
