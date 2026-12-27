// Temporary. Shows how long macOS takes to report a new wallpaper, on a throwaway GitHub machine only.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

if (process.env.GITHUB_ACTIONS !== 'true') throw new Error('Only for GitHub machines.');
const source = readFileSync('apps/desktop/electron/os/macos.ts', 'utf8');
const text = (name) => source.split(`const ${name} = \``)[1].split('`;')[0];
const script = (name) => text(name).replace('${DISPLAY_ID}', text('DISPLAY_ID'));

const out = join(process.env.RUNNER_TEMP, 'probe');
mkdirSync(out, { recursive: true });
const began = Date.now();
function run(label, program, args, timeout = 30_000) {
  const start = Date.now();
  const { status, stdout, stderr } = spawnSync(program, args, { encoding: 'utf8', timeout });
  const said = `${stdout ?? ''}${stderr ?? ''}`.trim().slice(0, 1500);
  console.log(`[${((start - began) / 1000).toFixed(1)}s] ${label}: ${status} in ${Date.now() - start} ms: ${said}`);
  return said;
}
const js = (label, code, ...args) => run(label, '/usr/bin/osascript', ['-l', 'JavaScript', '-e', code, ...args]);
const read = (label) => js(label, script('READ_WALLPAPER'));
const photograph = (name) => run(`photograph ${name}`, '/usr/sbin/screencapture', ['-x', join(out, `${name}.png`)]);

run('system', '/usr/bin/sw_vers', []);
run('wallpaper processes', '/usr/bin/pgrep', ['-lf', 'allpaper']);
read('before');
photograph('before');

for (const [name, folder] of [
  ['temporary', out],
  ['support', join(process.env.HOME, 'Library/Application Support/Probe')],
]) {
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `${name}.png`);
  copyFileSync('apps/web/public/share.png', file);
  js(`set ${name}`, script('SET_WALLPAPER'), JSON.stringify([file]));
  let seen = false;
  for (let i = 0; i < 25 && !seen; i++) {
    seen = read(`read ${name} ${i}`).includes(`${name}.png`);
    await wait(500);
  }
  photograph(name);
  console.log(`RESULT ${name}: ${seen ? 'reported' : 'never reported'}`);
}
run('wallpaper processes', '/usr/bin/pgrep', ['-lf', 'allpaper']);
run('log', '/usr/bin/log', ['show', '--last', '3m', '--style', 'compact', '--predicate', 'process == "WallpaperAgent" AND messageType == error'], 60_000);
