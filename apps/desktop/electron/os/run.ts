import { execFile } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

export type RunOptions = {
  timeoutMs?: number;
  /** Extra environment variables: how values reach a fixed script without being pasted into it. */
  env?: Record<string, string>;
  /** True when the command alters the computer. Such commands are only written down in a dry run. */
  changes?: boolean;
};
export type Run = (file: string, args: readonly string[], options?: RunOptions) => Promise<string>;

export class CommandError extends Error {
  constructor(
    message: string,
    readonly missing: boolean,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 10_000;

export const createRun =
  (dryRun: DryRun | null): Run =>
  (file, args, { timeoutMs = TIMEOUT_MS, env = {}, changes = false } = {}) => {
    if (changes && dryRun) {
      dryRun.note('run', { file, args, env });
      return Promise.resolve('');
    }
    return new Promise((resolve, reject) => {
      const options = { timeout: timeoutMs, env: { ...process.env, ...env }, windowsHide: true, maxBuffer: 8 * 1024 * 1024 };
      execFile(file, [...args], options, (error, stdout, stderr) => {
        if (!error) return resolve(stdout);
        const name = path.basename(file);
        if (error.code === 'ENOENT') return reject(new CommandError(`${name} was not found on this computer.`, true));
        if (error.killed) return reject(new CommandError(`${name} did not answer within ${timeoutMs / 1000} seconds.`, false));
        reject(new CommandError(stderr.trim().split('\n').at(-1) || `${name} failed.`, false));
      });
    });
  };

/** Records what would have been changed. Used with DESKMOOD_DRY_RUN=1. */
export class DryRun {
  constructor(private readonly file: string) {}

  note(action: string, detail: unknown): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    appendFileSync(this.file, `${new Date().toISOString()} ${action} ${JSON.stringify(detail)}\n`);
  }
}
