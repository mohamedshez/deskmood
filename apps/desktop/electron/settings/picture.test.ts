import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { tempFolder } from '../testing/folder';
import { isUsablePicture } from './picture';

it('accepts only an existing local picture of a type the system can show', () => {
  const folder = tempFolder();
  const file = (name: string) => path.join(folder, name);
  for (const name of ['a.PNG', 'b.heic', 'c.txt']) writeFileSync(file(name), '');
  mkdirSync(file('folder.png'));
  expect(isUsablePicture(file('a.PNG'), 'linux')).toBe(true);
  expect(isUsablePicture(file('b.heic'), 'macos')).toBe(true);
  expect(isUsablePicture(file('b.heic'), 'windows')).toBe(false);
  expect(isUsablePicture(file('c.txt'), 'macos')).toBe(false);
  expect(isUsablePicture(file('missing.png'), 'macos')).toBe(false);
  expect(isUsablePicture(file('folder.png'), 'macos')).toBe(false);
  expect(isUsablePicture('a.png', 'macos')).toBe(false);
  expect(isUsablePicture('\\\\server\\share\\a.png', 'windows')).toBe(false);
  expect(isUsablePicture('//server/share/a.png', 'windows')).toBe(false);
});
