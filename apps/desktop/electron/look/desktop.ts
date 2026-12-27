import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { Look, Result } from '@deskmood/core';
import { z } from 'zod';
import { writeAtomic } from '../files';
import { picture, type Appearance, type DesktopSystem } from '../os/types';
import { attempt, fail, messageOf, ok } from '../result';
import type { Drawings } from './drawings';
import type { OriginalStore } from './original';
import type { Size } from './renderer';

/** What should be on the desktop. With neither a look nor a picture, the original belongs there. */
export type Target = { look: Look | null; picture: string | null; fromRule?: boolean };
export type Allowed = { wallpaper: boolean; systemAppearance: boolean };

type Parts = {
  folder: string;
  system: DesktopSystem;
  original: OriginalStore;
  drawings: Drawings;
  render: (look: Look, size: Size) => Promise<Uint8Array>;
  size: () => Size;
};

const NOTHING: Allowed = { wallpaper: false, systemAppearance: false };
const either = (a: Allowed, b: Allowed): Allowed => ({
  wallpaper: a.wallpaper || b.wallpaper,
  systemAppearance: a.systemAppearance || b.systemAppearance,
});

const shownSchema = z.object({
  key: z.string().nullable(),
  due: z.object({ wallpaper: z.boolean(), systemAppearance: z.boolean() }).default(NOTHING),
});
type Shown = z.infer<typeof shownSchema>;

export const SUPERSEDED = 'A newer choice was made, so this one was skipped.';

const isEmpty = (target: Target) => target.look === null && target.picture === null;

/** Puts looks on the desktop, one at a time, and remembers what is there. */
export class Desktop {
  private readonly shownFile: string;
  /**
   * What is on the desktop now. `due` names the parts that came from a rule, or that a rule kept the user's picture
   * from. They change back to the user's own choice after the rule, also if looks may no longer change them by then.
   */
  private shown: Shown;
  /** Identifies the last target asked for, so a failing change is not repeated every few seconds. */
  private asked: string | null;
  private generation = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly parts: Parts) {
    this.shownFile = path.join(parts.folder, 'shown.json');
    this.shown = this.loadShown();
    this.asked = this.shown.key;
  }

  /** Changes the desktop only when the target differs from the last one asked for, and answers null when it does not. */
  async follow(target: Target, allowed: Allowed): Promise<Result<string | null> | null> {
    if (this.keyOf(target) !== this.asked) return isEmpty(target) ? this.restore(target) : this.show(target, allowed);
    if (!target.fromRule) this.tryRemember(this.shown.key, NOTHING);
    return null;
  }

  /** The user chose a picture that has to wait for a rule to end. */
  oweWallpaper(): void {
    this.tryRemember(this.shown.key, { ...this.shown.due, wallpaper: true });
  }

  /** Leaves the desktop as it is and treats this target as already on it, also after a restart. */
  accept(target: Target): void {
    this.asked = this.keyOf(target);
    this.tryRemember(this.asked, NOTHING);
  }

  /** After a change that failed: goes back to this earlier target without trying it again. What is saved is still right. */
  giveUp(earlier: Target): void {
    this.asked = this.keyOf(earlier);
  }

  /** Answers with what the user still has to do by hand, or null. */
  async show(target: Target, allowed: Allowed): Promise<Result<string | null>> {
    const generation = ++this.generation;
    const key = this.keyOf(target);
    this.asked = key;
    const partsNow = () => (target.fromRule ? allowed : either(allowed, this.shown.due));
    return attempt(async () => {
      const drawn = partsNow().wallpaper && !target.picture && target.look ? await this.draw(target.look) : null;
      return this.inTurn(async () => {
        if (generation !== this.generation) {
          if (drawn) this.parts.drawings.remove(drawn);
          return fail(SUPERSEDED);
        }
        const parts = partsNow();
        const { due } = this.shown;
        // Counts from the start, because the rule may end while its look is still being put on.
        if (target.fromRule) this.shown = { ...this.shown, due: either(allowed, due) };
        try {
          await this.change(parts.wallpaper ? (target.picture ?? drawn) : null, parts.systemAppearance ? target.look : null);
        } catch (error) {
          this.shown = { ...this.shown, due };
          throw error;
        }
        const endsRuleMode = !target.fromRule && !target.look && this.shown.due.systemAppearance;
        const note = endsRuleMode ? await this.parts.original.restoreAppearance(this.parts.system) : null;
        // Another target may have been accepted while this one was being put on.
        this.remember(generation === this.generation ? this.asked : key, target.fromRule ? either(allowed, this.shown.due) : NOTHING);
        return ok(note);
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
        this.remember(null, NOTHING);
        return ok(note);
      }),
    );
  }

  /** Puts the original back on displays that were not connected at the time. Answers null when there was nothing to do. */
  async resume(): Promise<Result<string | null> | null> {
    const { original, system } = this.parts;
    if (!original.waiting) return null;
    try {
      const resumed = await this.inTurn(() => original.resume(system));
      return resumed && ok(resumed.note);
    } catch (error) {
      return fail(messageOf(error));
    }
  }

  private async draw(look: Look): Promise<string> {
    return this.parts.drawings.save(await this.parts.render(look, this.parts.size()));
  }

  private async change(wallpaper: string | null, mode: Look | null): Promise<void> {
    const { system, original, drawings } = this.parts;
    if (!wallpaper && !mode) return;
    try {
      await original.prepare(system, { wallpaper: wallpaper !== null, appearance: mode !== null });
    } catch (error) {
      throw new Error('Your current desktop could not be recorded, so nothing was changed.', { cause: error });
    }
    // Light and dark mode goes first. It is the part a system may refuse, and then nothing else was changed yet.
    const before = mode && wallpaper ? await system.getAppearance().catch(() => null) : null;
    if (mode) await this.setAppearance({ mode: mode.mode, options: {} });
    if (wallpaper) {
      try {
        // The system may have asked for permission for a while. Meanwhile a display or another picture may have come.
        if (mode) await original.prepare(system, { wallpaper: true, appearance: false });
        original.markChanged('wallpaper', wallpaper);
        await system.setWallpaper(picture(wallpaper));
      } catch (error) {
        await original.unmarkSame('wallpaper', system);
        if (before) await this.setAppearance(before).catch(() => undefined);
        await original.unmarkSame('appearance', system);
        throw error;
      }
      await this.tidy(wallpaper, drawings);
    }
  }

  private async setAppearance(appearance: Appearance): Promise<void> {
    const { system, original } = this.parts;
    original.markChanged('appearance');
    try {
      await system.setAppearance(appearance);
    } catch (error) {
      await original.unmarkSame('appearance', system);
      throw error;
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

  /** Keeps what is on the desktop for the next start. Without a key, nothing of ours has to be there. */
  private remember(key: string | null, due: Allowed): void {
    this.shown = { key, due };
    if (key === null && !due.wallpaper && !due.systemAppearance) rmSync(this.shownFile, { force: true });
    else writeAtomic(this.shownFile, JSON.stringify(this.shown));
  }

  /** For when nothing on the desktop changes. If it cannot be saved, it still counts until the app is closed. */
  private tryRemember(key: string | null, due: Allowed): void {
    if (JSON.stringify(this.shown) === JSON.stringify({ key, due })) return;
    try {
      this.remember(key, due);
    } catch {
      // The next change saves it.
    }
  }

  private loadShown(): Shown {
    try {
      return shownSchema.parse(JSON.parse(readFileSync(this.shownFile, 'utf8')));
    } catch {
      return { key: null, due: NOTHING };
    }
  }
}
