import { expect, test } from 'vitest';
import { photoWarning } from './photo';

const screen = { width: 1920, height: 1080 };

test('only warns about scaling or cropping when needed', () => {
  expect(photoWarning({ width: 3840, height: 2160 }, screen)).toBeNull();
  expect(photoWarning({ width: 960, height: 540 }, screen)).toContain('soft');
  expect(photoWarning({ width: 2000, height: 2000 }, screen)).toContain('cropped');
  expect(photoWarning({ width: 600, height: 900 }, screen)).toMatch(/soft.*cropped.*1920 × 1080/);
  expect(photoWarning({ width: 0, height: 0 }, screen)).toContain('check');
});
