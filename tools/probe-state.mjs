/** Temporary. Says what macOS answers about the wallpaper at one point of a job. Only for GitHub's machines. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

if (process.env.GITHUB_ACTIONS !== 'true') throw new Error('Only for GitHub machines.');
const [name, action, file] = process.argv.slice(2);
const source = readFileSync('apps/desktop/electron/os/macos.ts', 'utf8');
const part = (id) => source.split(`const ${id} = \``)[1].split('`;')[0];
const script = (id) => part(id).replace('${DISPLAY_ID}', () => part('DISPLAY_ID'));
const run = (label, program, args) => {
  const start = Date.now();
  const { status, stdout, stderr, error } = spawnSync(program, args, { encoding: 'utf8', timeout: 40_000 });
  const text = `${stdout ?? ''}${stderr ?? ''}${error ? error.message : ''}`.trim().split('\n').slice(0, 12).join(' / ');
  console.log(`STATE ${name} | ${label} | ${status} in ${Date.now() - start} ms | ${text.slice(0, 900)}`);
};
const read = () => run('read', 'osascript', ['-l', 'JavaScript', '-e', script('READ_WALLPAPER')]);
mkdirSync('.logs/probe', { recursive: true });
run('load', 'uptime', []);
run('agents', 'sh', ['-c', 'ps -axo pid,etime,time,stat,command | grep -i wallpaper | grep -v grep | grep -v probe-state | cut -c1-150']);
if (action === 'restart') run('restart the agent', 'killall', ['WallpaperAgent']);
if (action === 'restart') run('wait', 'sleep', ['5']);
read();
if (action === 'set') {
  run('set', 'osascript', ['-l', 'JavaScript', '-e', script('SET_WALLPAPER'), JSON.stringify([file])]);
  read();
  run('wait', 'sleep', ['3']);
  read();
}
run('crashes', 'sh', ['-c', 'ls -t ~/Library/Logs/DiagnosticReports /Library/Logs/DiagnosticReports 2>/dev/null | head -8']);
run('photo', 'screencapture', ['-x', `.logs/probe/${name}.png`]);
