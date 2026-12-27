import { existsSync } from 'node:fs';
import { expect, test } from './livery';

test('opens on a welcome page and changes nothing', async ({ livery }) => {
  const window = await livery.open();
  await expect(window.getByRole('heading', { level: 1, name: 'Nothing changes until you ask' })).toBeVisible();
  await window.getByRole('button', { name: 'Choose a look' }).click();
  await expect(window.getByRole('heading', { level: 1, name: 'Looks' })).toBeVisible();
  await expect(window.getByText('Nothing to put back.')).toBeVisible();
  expect(livery.changes()).toEqual([]);
});

test('applies a look, then puts the original desktop back', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Looks');
  await window.getByRole('button', { name: 'Apply Marshal' }).click();
  await expect(window.getByRole('button', { name: 'Marshal, applied. Apply again' })).toBeEnabled();

  const [change, ...more] = livery.changes();
  expect(more).toEqual([]);
  // The drawing is a new PNG in the app's own folder, and it was really made.
  const drawing = change?.match(/look-[0-9a-f-]+\.png/)?.[0];
  expect(drawing).toBeDefined();
  expect(existsSync(livery.file(`wallpapers/${drawing}`))).toBe(true);
  expect(existsSync(livery.file('original.json'))).toBe(true);

  await window.getByRole('button', { name: 'Put my original desktop back' }).click();
  await expect(window.getByText('Nothing to put back.')).toBeVisible();
  await expect(window.getByRole('button', { name: 'Apply Marshal' })).toBeVisible();
  expect(existsSync(livery.file('original.json'))).toBe(false);
});

test('makes a look of your own and deletes it with a way back', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Looks');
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
  expect(livery.changes()).toHaveLength(1);

  await window.getByRole('button', { name: 'Delete Harbour' }).click();
  await expect(window.getByRole('button', { name: 'Edit Harbour', exact: true })).toBeHidden();
  await window.getByRole('region', { name: 'Undo' }).getByRole('button', { name: 'Undo' }).click();
  await expect(window.getByRole('button', { name: 'Edit Harbour', exact: true })).toBeVisible();
});
