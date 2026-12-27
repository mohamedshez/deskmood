import { spawn } from 'node:child_process';
import path from 'node:path';
import { Lines, parseLine, type Facts, type Live } from './windows-facts';
import { WINDOWS_SCRIPT } from './windows-script';

/** What the reader needs from a started program. */
export type Running = {
  onText(listener: (piece: string) => void): void;
  /** Called at most once, with the reason in words. `missing` means it could not start at all. */
  onEnd(listener: (reason: string, missing: boolean) => void): void;
  kill(): void;
};
type Start = (plain: boolean) => Running;

/** Figures older than this are not shown as if they were from now. */
const STALE_MS = 15_000;
/** Counted while the computer is awake, so sleep does not look like a reader that stopped answering. */
const CHECK_EVERY_MS = 5000;
const SILENT_CHECKS = 8;
/** How long to wait before each new attempt. After the last one the app does without. */
const RETRY_AFTER_MS = [2000, 10_000];
const HEALTHY_MS = 5 * 60_000;
const ERROR_LENGTH = 500;

/**
 * The module folders of a newer PowerShell are left out. When the app was started from one, Windows PowerShell would
 * look there for its own commands and fail. Without the variable it uses its own folders.
 */
export function readerEnvironment(from: NodeJS.ProcessEnv, plain: boolean): NodeJS.ProcessEnv {
  const kept = Object.entries(from).filter(([name]) => name.toLowerCase() !== 'psmodulepath');
  return { ...Object.fromEntries(kept), DESKMOOD_PARENT: String(process.pid), DESKMOOD_PLAIN: plain ? '1' : '' };
}

/** Starts Windows PowerShell without a window. It follows this process and ends with it. */
export function startPowerShell(plain: boolean): Running {
  const system = path.win32.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32');
  const child = spawn(path.win32.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_SCRIPT], {
    // Not the app's own folder, which could then not be removed while this runs.
    cwd: system,
    env: readerEnvironment(process.env, plain),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  let problem = '';
  child.stderr.on('data', (piece: string) => {
    problem = (problem + piece).slice(0, ERROR_LENGTH);
  });
  return {
    onText: (listener) => child.stdout.on('data', listener),
    onEnd: (listener) => {
      let ended = false;
      const end = (reason: string, missing: boolean) => {
        if (ended) return;
        ended = true;
        listener(reason, missing);
      };
      child.on('error', (error) => end(error.message, child.pid === undefined));
      child.on('close', (code) => end(problem.replace(/\s+/g, ' ').trim() || `It ended with code ${code}.`, false));
    },
    kill: () => void child.kill(),
  };
}

/** Keeps one reader running while it is wanted, and gives up after a few failures instead of trying for ever. */
export class WindowsReader {
  facts: Facts | null = null;
  gaveUp = false;
  /** Why the last attempt ended, in words. */
  lastProblem: string | null = null;
  private lastLive: { live: Live; at: number } | null = null;
  private child: Running | null = null;
  private wanted = false;
  private failures = 0;
  private startedAt = 0;
  private silentChecks = 0;
  private retry: NodeJS.Timeout | null = null;
  private checking: NodeJS.Timeout | null = null;
  private readonly waiting = new Set<() => void>();

  constructor(private readonly launch: Start = startPowerShell) {}

  /** The live figures, or null when they are missing or old. */
  get live(): Live | null {
    return this.lastLive && Date.now() - this.lastLive.at <= STALE_MS ? this.lastLive.live : null;
  }

  start(): void {
    if (this.wanted) return;
    this.wanted = true;
    if (!this.gaveUp) this.open();
  }

  stop(): void {
    this.wanted = false;
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
    this.close();
  }

  /** Waits until the condition holds, the reader gave up or the time is over. Answers whether the condition holds. */
  async until(condition: () => boolean, ms: number): Promise<boolean> {
    if (condition() || this.gaveUp) return condition();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(limit);
        this.waiting.delete(look);
        resolve(condition());
      };
      const look = () => {
        if (condition() || this.gaveUp) finish();
      };
      const limit = setTimeout(finish, ms);
      this.waiting.add(look);
    });
  }

  private open(): void {
    this.silentChecks = 0;
    this.startedAt = Date.now();
    let child: Running;
    try {
      // The last attempt leaves out the compiled part, in case that is what fails.
      child = this.launch(this.failures === RETRY_AFTER_MS.length);
    } catch (error) {
      this.failed(error instanceof Error ? error.message : String(error), true);
      return;
    }
    this.child = child;
    const lines = new Lines();
    child.onText((piece) => {
      if (this.child === child) for (const line of lines.push(piece)) this.take(line);
    });
    child.onEnd((reason, missing) => {
      if (this.child === child) this.failed(reason, missing);
    });
    this.checking = setInterval(() => {
      this.silentChecks += 1;
      if (this.silentChecks >= SILENT_CHECKS) this.failed('It stopped answering.', false);
    }, CHECK_EVERY_MS);
  }

  private take(line: string): void {
    const read = parseLine(line);
    if (!read) return;
    this.silentChecks = 0;
    if (read.kind === 'facts') this.facts = read;
    else this.lastLive = { live: read, at: Date.now() };
    if (Date.now() - this.startedAt > HEALTHY_MS) this.failures = 0;
    this.tell();
  }

  private failed(reason: string, missing: boolean): void {
    this.close();
    this.lastProblem = reason;
    const delay = RETRY_AFTER_MS[this.failures];
    this.failures += 1;
    if (missing || delay === undefined) this.gaveUp = true;
    else if (this.wanted) {
      this.retry = setTimeout(() => {
        this.retry = null;
        this.open();
      }, delay);
    }
    this.tell();
  }

  private close(): void {
    const { child } = this;
    this.child = null;
    this.lastLive = null;
    if (this.checking) clearInterval(this.checking);
    this.checking = null;
    child?.kill();
  }

  private tell(): void {
    for (const look of [...this.waiting]) look();
  }
}
