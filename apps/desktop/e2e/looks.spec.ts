import { existsSync } from 'node:fs';
import { expect, test } from './deskmood';

test('opens on a welcome page and changes nothing', async ({ deskmood }) => {
  const window = await deskmood.open();
  await expect(window.getByRole('heading', { level: 1, name: 'Nothing changes until you ask' })).toBeVisible();
  await window.getByRole('button', { name: 'Choose a look' }).click();
  await expect(window.getByRole('heading', { level: 1, name: 'Looks' })).toBeVisible();
  await expect(window.getByText('Nothing to put back.')).toBeVisible();
  expect(deskmood.changes()).toEqual([]);
});

test('applies a look, then puts the original desktop back', async ({ deskmood }) => {
  const window = await deskmood.openPastWelcome();
  await deskmood.go('Looks');
  const started = Date.now();
  await window.getByRole('button', { name: 'Apply Marshal' }).click();
  // Drawing the wallpaper can take longer than the usual wait on a slow machine. The log shows how long it took.
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeEnabled({ timeout: 40_000 });
  console.log(`Applying a look took ${Date.now() - started} ms.`);

  const [change, ...more] = deskmood.changes();
  expect(more).toEqual([]);
  // The drawing is a new PNG in the app's own folder, and it was really made.
  const drawing = change?.match(/look-[0-9a-f-]+\.png/)?.[0];
  expect(drawing).toBeDefined();
  expect(existsSync(deskmood.file(`wallpapers/${drawing}`))).toBe(true);
  expect(existsSync(deskmood.file('original.json'))).toBe(true);

  await window.getByRole('button', { name: 'Put my original desktop back' }).click();
  await expect(window.getByText('Nothing to put back.')).toBeVisible();
  await expect(window.getByRole('button', { name: 'Apply Marshal' })).toBeVisible();
  expect(existsSync(deskmood.file('original.json'))).toBe(false);
});

test('makes a look of your own and deletes it with a way back', async ({ deskmood }) => {
  const window = await deskmood.openPastWelcome();
  await deskmood.go('Looks');
  await window.getByRole('button', { name: 'Make a look' }).click();

  const editor = window.getByRole('dialog', { name: 'Make a look' });
  const name = editor.getByRole('textbox', { name: 'Name' });
  await name.fill('');
  await expect(editor.getByRole('button', { name: 'Save and apply' })).toBeDisabled();
  await name.fill('Harbour');
  await editor.getByRole('combobox', { name: 'Pattern' }).selectOption('Hoops');
  await editor.getByRole('button', { name: 'Save and apply' }).click();
  await expect(editor).toBeHidden();
  await expect(window.getByRole('button', { name: 'Harbour, applied. Apply again' })).toBeVisible();
  expect(deskmood.changes()).toHaveLength(1);

  await window.getByRole('button', { name: 'Delete Harbour' }).click();
  await expect(window.getByRole('button', { name: 'Edit Harbour', exact: true })).toBeHidden();

  // Undo brings the look back without taking away what was done after it was deleted.
  await window.getByRole('button', { name: 'Keep Ferry in favourites' }).click();
  await window.getByRole('button', { name: 'Make a look' }).click();
  await name.fill('Quay');
  await editor.getByRole('button', { name: 'Save only' }).click();
  await expect(window.getByRole('button', { name: 'Edit Quay', exact: true })).toBeVisible();
  await window.getByRole('region', { name: 'Undo' }).getByRole('button', { name: 'Undo' }).click();
  await expect(window.getByRole('button', { name: 'Edit Harbour', exact: true })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Harbour, applied. Apply again' })).toBeVisible();
  await expect.poll(() => deskmood.changes()).toHaveLength(2);
  await expect(window.getByRole('button', { name: 'Edit Quay', exact: true })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Keep Ferry in favourites' })).toHaveAttribute('aria-pressed', 'true');

  await window.getByRole('button', { name: 'Delete Harbour' }).click();
  await window.getByRole('button', { name: 'Apply Marshal' }).click();
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeVisible();
  await window.getByRole('region', { name: 'Undo' }).getByRole('button', { name: 'Undo' }).click();
  await expect(window.getByRole('region', { name: 'Undo' })).toBeHidden();
  await expect(window.getByRole('button', { name: 'Edit Harbour', exact: true })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeVisible();
});
