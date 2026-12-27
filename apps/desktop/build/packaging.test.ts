import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND, DOWNLOADS } from '@deskmood/core';
import { afterAll, expect, it } from 'vitest';
import { X11_SWITCH } from '../electron/x11';
import nameInstallers from './name-installers.mjs';

const config = readFileSync(fileURLToPath(new URL('../electron-builder.yml', import.meta.url)), 'utf8');
const folder = mkdtempSync(join(tmpdir(), 'deskmood-names-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

it('packages the app under the brand name and id', () => {
  expect(config).toContain(`\nappId: ${BRAND.appId}\n`);
  expect(config).toContain(`\nproductName: ${BRAND.name}\n`);
  expect(config).toContain(`packageName: ${BRAND.slug}\n`);
});

it('gives the Windows and Ubuntu installers the names the website links to', () => {
  expect(config).toContain(`artifactName: ${DOWNLOADS['windows-x64'].file}\n`);
  expect(config).toContain(`artifactName: ${DOWNLOADS['linux-x64'].file}\n`);
});

it('gives the Mac installers the names the website links to', () => {
  const built = ['arm64', 'x64'].map((arch) => join(folder, `Deskmood-mac-${arch}.dmg`));
  for (const path of built) writeFileSync(path, '');
  nameInstallers({ artifactPaths: built });
  expect(config).toContain('artifactName: Deskmood-mac-${arch}.dmg\n');
  expect(readdirSync(folder).sort()).toEqual([DOWNLOADS['mac-arm64'].file, DOWNLOADS['mac-x64'].file].sort());
});

it('opens on X11 from the Ubuntu applications menu, because Chromium chooses before any of our code runs', () => {
  const linux = config.slice(config.indexOf('\nlinux:\n'), config.indexOf('\ndeb:\n'));
  expect(linux).toContain(`\n  executableArgs:\n    - ${X11_SWITCH}\n`);
});

it('never turns the Chromium sandbox off', () => {
  expect(config).not.toContain('no-sandbox');
});
