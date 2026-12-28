import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from './deskmood';

test('keeps settings after a restart, and does not repaint the desktop', async ({ deskmood }) => {
  let window = await deskmood.openPastWelcome();
  await deskmood.go('Looks');
  await window.getByRole('button', { name: 'Apply Marshal' }).click();
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeEnabled();
  await deskmood.go('Settings');
  await window.getByRole('radio', { name: 'Dark' }).check({ force: true });
  // Quit at once: the last change must not be lost.
  await deskmood.close();
  const changesBefore = deskmood.changes();

  window = await deskmood.open();
  await expect(window.getByRole('heading', { level: 1, name: 'Marshal' })).toBeVisible();
  await deskmood.go('Settings');
  await expect(window.getByRole('radio', { name: 'Dark' })).toBeChecked();
  expect(deskmood.changes()).toEqual(changesBefore);
});

test('starts with the defaults when the settings file is damaged, and keeps the damaged file', async ({ deskmood }) => {
  const damaged = '{ "version": 1, "activeLookId": ';
  writeFileSync(deskmood.file('settings.json'), damaged);

  const window = await deskmood.open();
  const warning = window.getByRole('alert').filter({ hasText: 'Your settings file was damaged' });
  await expect(warning).toBeVisible();
  await window.getByRole('button', { name: 'Look around' }).click();
  await expect(warning).toBeVisible();

  const dismiss = window.getByRole('button', { name: 'Dismiss settings warning' });
  await expect(dismiss).toBeVisible();
  await dismiss.focus();
  await window.keyboard.press('Enter');
  await expect(warning).toBeHidden();
  await deskmood.go('Settings');
  await expect(warning).toBeHidden();

  const kept = readdirSync(deskmood.folder).filter((name) => name.startsWith('settings.damaged-'));
  expect(kept).toHaveLength(1);
  expect(readFileSync(deskmood.file(kept[0] ?? ''), 'utf8')).toBe(damaged);
});
