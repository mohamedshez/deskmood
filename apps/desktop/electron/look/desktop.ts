import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { Look, Result } from '@livery/core';
import { z } from 'zod';
import { writeAtomic } from '../files';
import { picture, type DesktopSystem } from '../os/types';
import { attempt, done, fail, ok } from '../result';
import type { Drawings } from './drawings';
import type { OriginalStore } from './original';
import type { Size } from './renderer';

/** What should be on the desktop. With neither a look nor a picture, the original belongs there. */
export type Target = { look: Look | null; picture: string | null };
export type Allowed = { wallpaper: boolean; systemAppearance: boolean };

type Parts = {
  folder: string;
  system: DesktopSystem;
  original: OriginalStore;
  drawings: Drawings;
  render: (look: Look, size: Size) => Promise<Uint8Array>;
  size: () => Size;
};

export const SUPERSEDED = 'A newer choice was made, so this one was skipped.';

const isEmpty = (target: Target) => target.look === null && target.picture === null;

/** Puts looks on the desktop, one at a time, and remembers what is there. */
export class Desktop {
  private readonly shownFile: string;
  /** Identifies the last target asked for, so a failing change is not repeated every few seconds. */
  private asked: string | null;
  private generation = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly parts: Parts) {
    this.shownFile = path.join(parts.folder, 'shown.json');
    this.asked = this.loadShown();
  }

  /** Changes the desktop only when the target differs from the last one asked for, and answers null when it does not. */
  async follow(target: Target, allowed: Allowed): Promise<Result<string | null> | null> {
    if (this.keyOf(target) === this.asked) return null;
    if (isEmpty(target)) return this.restore(target);
    const shown = await this.show(target, allowed);
    return shown.ok ? ok(null) : shown;
  }

  /** Leaves the desktop as it is and treats this target as already on it. */
  accept(target: Target): void {
    this.asked = this.keyOf(target);
  }

  async show(target: Target, allowed: Allowed): Promise<Result> {
    const generation = ++this.generation;
    const key = this.keyOf(target);
    this.asked = key;
    return attempt(async () => {
      const drawn = allowed.wallpaper && !target.picture && target.look ? await this.draw(target.look) : null;
      return this.inTurn(async () => {
        if (generation !== this.generation) {
          if (drawn) this.parts.drawings.remove(drawn);
          return fail(SUPERSEDED);
        }
        await this.change(allowed.wallpaper ? (target.picture ?? drawn) : null, allowed.systemAppearance ? target.look : null);
        writeAtomic(this.shownFile, JSON.stringify({ key }));
        return done;
      });
    });
  }

  /** Puts the original back. `next` is what counts as already handled afterwards. */
  async restore(next: Target): Promise<Result<string | null>> {
    this.generation++;
    this.asked = this.keyOf(next);
    return attempt(() =>
      this.inTurn(async () => {
        const note = await this.parts.original.restore(this.parts.system);
        rmSync(this.shownFile, { force: true });
        return ok(note);
      }),
    );
  }

  private async draw(look: Look): Promise<string> {
    return this.parts.drawings.save(await this.parts.render(look, this.parts.size()));
  }

  private async change(wallpaper: string | null, mode: Look | null): Promise<void> {
    const { system, original, drawings } = this.parts;
    if (!wallpaper && !mode) return;
    try {
      await original.record(system);
    } catch (error) {
      throw new Error('Your current desktop could not be recorded, so nothing was changed.', { cause: error });
    }
    if (wallpaper) {
      original.markChanged('wallpaper');
      await system.setWallpaper(picture(wallpaper));
      await this.tidy(wallpaper, drawings);
    }
    if (mode) {
      original.markChanged('appearance');
      await system.setAppearance({ mode: mode.mode, options: {} });
    }
  }

  private async tidy(current: string, drawings: Drawings): Promise<void> {
    try {
      const { pictures } = await this.parts.system.getWallpaper();
      drawings.prune([current, ...pictures.flatMap((p) => (p.kind === 'file' ? [p.file] : []))]);
    } catch {
      // Old drawings only take up a little space. The next change tries again.
    }
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** The screen size matters to a drawing, but not to the user's own picture. */
  private keyOf({ look, picture: file }: Target): string | null {
    if (!look && !file) return null;
    const { width, height } = this.parts.size();
    return JSON.stringify([file ?? `${width}x${height}`, look && { ...look, name: '' }]);
  }

  private loadShown(): string | null {
    try {
      return z.object({ key: z.string() }).parse(JSON.parse(readFileSync(this.shownFile, 'utf8'))).key;
    } catch {
      return null;
    }
  }
}
