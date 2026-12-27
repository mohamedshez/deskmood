import { readFileSync } from 'node:fs';

const TRIES = 3;
const WAIT_MS = 50;

export const isMissing = (error: unknown) => error instanceof Error && 'code' in error && error.code === 'ENOENT';

/**
 * The text of one of our own files, or null when there is no such file. Throws when it is there but cannot be opened.
 * A backup program or a virus scanner may hold a file for a moment, so it is tried a few times.
 */
export function readSaved(file: string): string | null {
  for (let left = TRIES - 1; ; left--) {
    try {
      return readFileSync(file, 'utf8');
    } catch (error) {
      if (isMissing(error)) return null;
      if (left === 0) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, WAIT_MS);
    }
  }
}
