import { spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './testing/folder';
import { X11_SWITCH, runOnX11 as launch } from './x11';

// Exercise the fallback in-process. The execve test needs its own process to replace.
const runOnX11 = (args: string[], program: string) => launch(args, program, null);

/** Stands in for the app: notes its arguments and ends with the given code. */
function fakeApp(code: number) {
  const folder = tempFolder();
  const program = path.join(folder, 'app');
  const seen = path.join(folder, 'seen');
  writeFileSync(program, `#!/bin/sh\nprintf '%s\\n' "$@" > '${seen}'\nexit ${code}\n`);
  chmodSync(program, 0o755);
  return { program, seen: () => readFileSync(seen, 'utf8').trimEnd().split('\n') };
}

describe.skipIf(process.platform === 'win32')('a start from a terminal', () => {
  it('replaces the launcher instead of leaving it waiting', () => {
    const { program } = fakeApp(0);
    writeFileSync(program, '#!/bin/sh\necho "$$"\nexit 7\n');
    const moduleUrl = new URL('./x11.ts', import.meta.url).href;
    const script = `
      import { runOnX11 } from ${JSON.stringify(moduleUrl)};
      process.exit(runOnX11(['deskmood'], process.argv[1]) ?? 1);
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script, program], { encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(7);
    expect(Number(result.stdout.trim())).toBe(result.pid);
  });

  it('runs the app again with the switch, keeping the arguments and the exit code', () => {
    const app = fakeApp(7);
    expect(runOnX11(['deskmood', '--self-test=/tmp/a b.json', '--hidden', '%U'], app.program)).toBe(7);
    expect(app.seen()).toEqual([X11_SWITCH, '--self-test=/tmp/a b.json', '--hidden', '%U']);
    expect(runOnX11(['deskmood'], fakeApp(0).program)).toBe(0);
  });

  it('replaces another display system, whose switch would win by coming last', () => {
    const app = fakeApp(0);
    expect(runOnX11(['deskmood', X11_SWITCH, '--ozone-platform=wayland', '-ozone-platform=wayland', '--hidden'], app.program)).toBe(0);
    expect(app.seen()).toEqual([X11_SWITCH, '--hidden']);
  });

  it('never starts a third time', () => {
    const app = fakeApp(0);
    runOnX11(['deskmood', '--hidden'], app.program);
    expect(runOnX11([app.program, ...app.seen()], '/must/not/start')).toBeNull();
    expect(() => app.seen()).not.toThrow();
  });

  it('reports a crash as a failure, and lets the app open when it cannot be started again', () => {
    const { program } = fakeApp(0);
    writeFileSync(program, '#!/bin/sh\nkill -9 $$\n');
    expect(runOnX11(['deskmood'], program)).toBe(1);
    expect(runOnX11(['deskmood'], '/no/such/program')).toBeNull();
  });
});
