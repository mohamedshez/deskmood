import { expect, it } from 'vitest';
import { matchesMacDownload } from './mac-file';

const expected = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

it('checks the contents even if the browser renamed a second download', async () => {
  expect(await matchesMacDownload(new File(['abc'], 'Deskmood (1).DMG'), expected)).toBe(true);
  expect(await matchesMacDownload(new File(['abd'], 'Deskmood.dmg'), expected)).toBe(false);
  expect(await matchesMacDownload(new File(['abc'], 'Deskmood.exe'), expected)).toBe(false);
  expect(await matchesMacDownload(new File(['abc'], 'Deskmood.dmg'), '')).toBe(false);
});

it('rejects empty and oversized files before reading them', async () => {
  for (const size of [0, 512 * 1024 * 1024 + 1]) {
    expect(await matchesMacDownload({ name: 'image.dmg', size } as File, expected)).toBe(false);
  }
});
