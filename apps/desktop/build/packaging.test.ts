import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BRAND, DOWNLOADS } from '@deskmood/core';
import { expect, it } from 'vitest';
import { X11_SWITCH } from '../electron/x11';

const config = readFileSync(fileURLToPath(new URL('../electron-builder.yml', import.meta.url)), 'utf8');

it('packages the app under the brand name and id', () => {
  expect(config).toContain(`\nappId: ${BRAND.appId}\n`);
  expect(config).toContain(`\nproductName: ${BRAND.name}\n`);
  expect(config).toContain(`packageName: ${BRAND.slug}\n`);
});

it('gives every installer the name the website links to', () => {
  for (const { file } of Object.values(DOWNLOADS)) expect(config).toContain(`artifactName: ${file}\n`);
});

it('opens on X11 from the Ubuntu applications menu, because Chromium chooses before any of our code runs', () => {
  const linux = config.slice(config.indexOf('\nlinux:\n'), config.indexOf('\ndeb:\n'));
  expect(linux).toContain(`\n  executableArgs:\n    - ${X11_SWITCH}\n`);
});

it('never turns the Chromium sandbox off', () => {
  expect(config).not.toContain('no-sandbox');
});
