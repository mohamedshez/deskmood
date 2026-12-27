import { expect, test } from './livery';

test('turns a widget on and off', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Widgets');
  const clock = window.getByRole('region', { name: 'Clock' }).getByRole('switch');
  await clock.check();

  const widget = await livery.widget('clock');
  await expect(widget.getByText(/\d{2}:\d{2}/).first()).toBeVisible();
  await expect.poll(() => livery.widgetShown('clock')).toBe(true);

  await clock.uncheck();
  await expect.poll(() => livery.widgetShown('clock')).toBe(false);
});

test('a rule takes effect and its effect ends when the rule is turned off', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Widgets');
  await window.getByRole('region', { name: 'Clock' }).getByRole('switch').check();
  await expect.poll(() => livery.widgetShown('clock')).toBe(true);

  await livery.go('Rules');
  await window.getByRole('button', { name: 'Make a rule' }).click();
  const editor = window.getByRole('dialog', { name: 'Make a rule' });
  await editor.getByRole('textbox', { name: 'Name' }).fill('Always quiet');
  // The same start and end covers the whole day, so the time of the test does not matter.
  await editor.getByLabel('From').fill('00:00');
  await editor.getByLabel('To', { exact: true }).fill('00:00');
  await editor.getByRole('checkbox', { name: 'hide the widgets' }).check();
  await editor.getByRole('button', { name: 'Save rule' }).click();
  await expect(editor).toBeHidden();

  await expect(window.getByText('In effect now')).toBeVisible();
  await expect.poll(() => livery.widgetShown('clock')).toBe(false);

  await window.getByRole('switch', { name: 'Use Always quiet' }).uncheck();
  await expect(window.getByText('In effect now')).toBeHidden();
  await expect.poll(() => livery.widgetShown('clock')).toBe(true);
});

test('removing a condition leaves the numbers of the others as they were', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Rules');
  await window.getByRole('button', { name: 'Make a rule' }).click();
  const editor = window.getByRole('dialog', { name: 'Make a rule' });
  await editor.getByRole('button', { name: 'Add a condition' }).click();
  const kinds = editor.getByRole('combobox', { name: 'Condition', exact: true });
  await kinds.nth(0).selectOption('idle');
  await kinds.nth(1).selectOption('idle');
  const minutes = editor.getByRole('spinbutton', { name: 'Minutes' });
  await minutes.nth(0).fill('5');
  await minutes.nth(1).fill('30');

  await editor.getByRole('button', { name: 'Remove condition 1' }).click();
  await expect(minutes).toHaveCount(1);
  await expect(minutes).toHaveValue('30');
});

test('undoing a deleted rule keeps a rule added since', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Rules');
  await window.getByRole('button', { name: 'Add On battery' }).click();
  await window.getByRole('button', { name: 'Delete On battery' }).click();
  await expect(window.getByRole('button', { name: 'Edit On battery' })).toBeHidden();
  await window.getByRole('button', { name: 'Add During a Zoom call' }).click();
  await expect(window.getByRole('button', { name: 'Edit During a Zoom call' })).toBeVisible();

  await window.getByRole('region', { name: 'Undo' }).getByRole('button', { name: 'Undo' }).click();
  await expect(window.getByRole('button', { name: 'Edit On battery' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Edit During a Zoom call' })).toBeVisible();
});

test('widgets a rule is hiding stay hidden when the app starts again', async ({ livery }) => {
  const window = await livery.openPastWelcome();
  await livery.go('Widgets');
  await window.getByRole('region', { name: 'Clock' }).getByRole('switch').check();
  await expect.poll(() => livery.widgetShown('clock')).toBe(true);

  await livery.go('Rules');
  await window.getByRole('button', { name: 'Make a rule' }).click();
  const editor = window.getByRole('dialog', { name: 'Make a rule' });
  await editor.getByRole('textbox', { name: 'Name' }).fill('Always quiet');
  await editor.getByLabel('From').fill('00:00');
  await editor.getByLabel('To', { exact: true }).fill('00:00');
  await editor.getByRole('checkbox', { name: 'hide the widgets' }).check();
  await editor.getByRole('button', { name: 'Save rule' }).click();
  await expect.poll(() => livery.widgetShown('clock')).toBe(false);
  await livery.close();

  const again = await livery.open();
  await livery.go('Rules');
  await expect(again.getByText('In effect now')).toBeVisible();
  // Long enough for a widget window to load and show itself by mistake.
  for (let check = 0; check < 15; check += 1) {
    expect(await livery.widgetShown('clock')).toBe(false);
    await again.waitForTimeout(200);
  }
});
