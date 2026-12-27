import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { tempFolder } from '../testing/folder';
import { DryRun, createRun } from './run';

const node = process.execPath;

it('passes arguments and environment through untouched, without a shell', async () => {
  const code = 'process.stdout.write(JSON.stringify([process.argv[1], process.env.GIVEN]))';
  const odd = '$(echo x); "y" \'z\'';
  expect(JSON.parse(await createRun(null)(node, ['-e', code, odd], { env: { GIVEN: odd } }))).toEqual([odd, odd]);
});

it('explains a missing program, a failure and a program that hangs', async () => {
  const run = createRun(null);
  await expect(run('no-such-program', [])).rejects.toMatchObject({ missing: true, message: 'no-such-program was not found on this computer.' });
  await expect(run(node, ['-e', 'console.error("first\\nlast"); process.exit(3)'])).rejects.toThrow(/^last$/);
  await expect(run(node, ['-e', 'setInterval(() => {}, 1000)'], { timeoutMs: 200 })).rejects.toThrow(/did not answer within 0.2 seconds/);
});

it('only writes changes down in a dry run, and still reads', async () => {
  const folder = tempFolder();
  const log = path.join(folder, 'dry-run.log');
  const made = path.join(folder, 'made');
  const run = createRun(new DryRun(log));
  await run(node, ['-e', 'require("fs").writeFileSync(process.argv[1], "")', made], { changes: true });
  expect(existsSync(made)).toBe(false);
  expect(readFileSync(log, 'utf8')).toContain(JSON.stringify(made));
  expect(await run(node, ['-p', '1 + 1'])).toMatch(/^2/);
});
