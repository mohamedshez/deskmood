/** Runs the interface with live reload and the desktop app on top of it. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { buildMain } from './build-main.mjs';

const PORT = 4320;
const address = `http://localhost:${PORT}`;
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const children = [];
function start(program, args, env = {}) {
  const child = spawn(program, args, { cwd: app, stdio: 'inherit', env: { ...process.env, ...env } });
  children.push(child);
  child.once('error', (error) => {
    console.error(error.message);
    stop(1);
  });
  child.once('exit', (code) => stop(code ?? 0));
  return child;
}

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0));

/** Another program on this port would otherwise be shown in the app's own window. */
function portInUse() {
  return new Promise((resolve) => {
    const socket = connect(PORT, 'localhost');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

async function ready() {
  for (let attempt = 0; attempt < 240 && !stopping; attempt++) {
    try {
      if ((await fetch(address)).ok) return !stopping;
    } catch {
      // Not listening yet.
    }
    await wait(250);
  }
  return false;
}

if (await portInUse()) {
  console.error(`Port ${PORT} is used by another program. Stop that program, then try again.`);
  process.exit(1);
}

// Started with node directly, not through npx, so stopping it stops the server itself.
start(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', 'ui', '--hostname', 'localhost', '--port', String(PORT)]);
await buildMain();
if (await ready()) start(require('electron'), process.platform === 'linux' ? ['.', '--ozone-platform=x11'] : ['.'], { DESKMOOD_UI_URL: address });
else if (!stopping) {
  console.error(`The interface did not start on ${address}.`);
  stop(1);
}
