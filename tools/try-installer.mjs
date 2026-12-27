/**
 * Installs the real installer, runs the installed app's self-test, photographs it and removes it.
 * It changes the wallpaper of the machine it runs on, so it only runs on GitHub's throwaway ones.
 * Usage: node tools/try-installer.mjs <folder with the installer> <folder for the results>
 */
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { DOWNLOADS } from '../packages/core/src/brand.ts';
import { platform } from './installer-platforms.mjs';

if (process.env.GITHUB_ACTIONS !== 'true' || !process.env.RUNNER_TEMP) {
  console.error('This installs software and changes the wallpaper. It only runs on GitHub Actions.');
  process.exit(1);
}

const [installerFolder, resultFolder] = process.argv.slice(2).map((path) => resolve(path));
mkdirSync(resultFolder, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => results.push({ name, result: ok ? 'passed' : 'failed', detail });
check.skip = (name, reason) => results.push({ name, result: 'skipped', detail: reason });

const start = (args, env) => spawn(platform.app, args, { env: { ...process.env, ...env }, stdio: 'inherit' });

function finished(child, seconds) {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      fail(new Error(`The app did not finish within ${seconds} seconds.`));
    }, seconds * 1000);
    child.once('error', fail);
    child.once('exit', (code) => {
      clearTimeout(timer);
      done(code);
    });
  });
}

async function selfTest() {
  const file = join(resultFolder, 'self-test.json');
  const code = await finished(start([`--self-test=${file}`], { LIVERY_ALLOW_DESKTOP_CHANGES: '1' }), 90);
  if (!existsSync(file)) throw new Error(`The app wrote no self-test report. It ended with code ${code}.`);
  const report = JSON.parse(readFileSync(file, 'utf8'));
  for (const item of report.checks) check(`Self-test: ${item.name}`, item.ok, item.detail);
  check('The self-test passed', report.ok === true && code === 0, `Version ${report.version}, exit code ${code}`);
}

async function photograph() {
  const child = start([], { LIVERY_DRY_RUN: '1', LIVERY_DATA_DIR: join(process.env.RUNNER_TEMP, 'livery-screenshot') });
  let ended = false;
  child.once('exit', () => (ended = true));
  child.once('error', () => (ended = true));
  try {
    await wait(12_000);
    check('The installed app stays open', !ended);
    if (ended) return;
    platform.whileRunning?.(check);
    const file = join(resultFolder, 'screenshot.png');
    try {
      platform.screenshot(file);
      check('Screenshot', statSync(file).size > 0, 'Look at screenshot.png in the results.');
    } catch (error) {
      check.skip('Screenshot', `This machine does not allow one: ${error.message}`);
    }
  } finally {
    if (!ended) {
      child.kill();
      await wait(3000);
    }
  }
}

const installer = join(installerFolder, DOWNLOADS[platform.id].file);
for (const [name, step] of [
  ['Install', () => platform.install(installer, check)],
  ['Self-test', selfTest],
  ['Open the app', photograph],
  ['Uninstall', () => platform.uninstall(check)],
]) {
  try {
    await step();
  } catch (error) {
    check(name, false, error.message);
    if (name === 'Install') break;
  }
}

const failed = results.filter(({ result }) => result === 'failed');
writeFileSync(join(resultFolder, 'installer.json'), `${JSON.stringify({ ok: failed.length === 0, results }, null, 2)}\n`);
const cell = (text) => String(text).replaceAll('|', '/').replaceAll(/\s+/g, ' ');
const table = results.map(({ name, result, detail }) => `| ${cell(name)} | ${result} | ${cell(detail)} |`);
const summary = [`### ${DOWNLOADS[platform.id].file}`, '', '| Check | Result | Detail |', '| --- | --- | --- |', ...table, ''].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
console.log(summary);
if (failed.length > 0) process.exitCode = 1;
