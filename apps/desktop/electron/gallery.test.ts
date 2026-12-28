import { readFileSync } from 'node:fs';
import { GALLERY } from '@deskmood/core';
import { expect, test } from 'vitest';

test.each(GALLERY)('ships the same $name preview on both surfaces and a full JPEG', ({ id }) => {
  const read = (file: string) => readFileSync(new URL(file, import.meta.url));
  const image = read(`../../web/public/gallery/${id}.jpg`);
  expect(image.readUInt16BE(0)).toBe(0xffd8);
  const preview = read(`../ui/public/preview/${id}.jpg`);
  expect(preview.equals(read(`../../web/public/preview/${id}.jpg`))).toBe(true);
  expect(preview.length).toBeLessThan(image.length);
});

test('offers twelve distinct wallpapers in each category', () => {
  expect(new Set(GALLERY.map(({ id }) => id)).size).toBe(60);
  for (const category of ['Gaming', 'Nature', 'Space', 'Material', 'Adventure']) {
    expect(GALLERY.filter((item) => item.category === category)).toHaveLength(12);
  }
});
