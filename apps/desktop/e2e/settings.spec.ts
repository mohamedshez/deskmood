import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from './livery';

test('keeps settings after a restart, and does not repaint the desktop', async ({ livery }) => {
  let window = await livery.openPastWelcome();
  await livery.go('Looks');
  await window.getByRole('button', { name: 'Apply Marshal' }).click();
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeEnabled();
  await livery.go('Settings');
  await window.getByRole('radio', { name: 'Dark' }).check({ force: true });
  // Quit at once: the last change must not be lost.
  await livery.close();
  const changesBefore = livery.changes();

  window = await livery.open();
  await expect(window.getByRole('heading', { level: 1, name: 'Marshal' })).toBeVisible();
  await livery.go('Settings');
  await expect(window.getByRole('radio', { name: 'Dark' })).toBeChecked();
  expect(livery.changes()).toEqual(changesBefore);
});

test('starts with the defaults when the settings file is damaged, and keeps the damaged file', async ({ livery }) => {
  const damaged = '{ "version": 1, "activeLookId": ';
  writeFileSync(livery.file('settings.json'), damaged);

  const window = await livery.open();
  const warning = window.getByRole('alert').filter({ hasText: 'Your settings file was damaged' });
  await expect(warning).toBeVisible();
  await window.getByRole('button', { name: 'Look around' }).click();
  await expect(warning).toBeVisible();

  const kept = readdirSync(livery.folder).filter((name) => name.startsWith('settings.damaged-'));
  expect(kept).toHaveLength(1);
  expect(readFileSync(livery.file(kept[0] ?? ''), 'utf8')).toBe(damaged);
});
