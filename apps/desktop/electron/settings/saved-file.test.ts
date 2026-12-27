import * as fs from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { tempFolder } from '../testing/folder';
import { readSaved } from './saved-file';

vi.mock('node:fs', async (load) => {
  const real = await load<typeof fs>();
  return { ...real, readFileSync: vi.fn(real.readFileSync) };
});

const busy = () => {
  throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
};

it('reads a file that another program holds for a moment', () => {
  const file = path.join(tempFolder(), 'settings.json');
  fs.writeFileSync(file, 'saved');
  vi.mocked(fs.readFileSync).mockImplementationOnce(busy).mockImplementationOnce(busy);
  expect(readSaved(file)).toBe('saved');
});

it('tells a file that stays closed from one that is missing', () => {
  const file = path.join(tempFolder(), 'settings.json');
  expect(readSaved(file)).toBeNull();
  vi.mocked(fs.readFileSync).mockImplementationOnce(busy).mockImplementationOnce(busy).mockImplementationOnce(busy);
  expect(() => readSaved(file)).toThrow('EBUSY');
});
