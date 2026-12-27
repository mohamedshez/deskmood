import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { fileTime, isInside, writeAtomic } from '../files';
import type { DesktopSystem, Picture } from '../os/types';

const savedPicture = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), file: z.string(), copy: z.string().nullable(), sha256: z.string().nullable() }),
  z.object({ kind: z.literal('colour') }),
  z.object({ kind: z.literal('unknown') }),
]);
const options = z.record(z.string(), z.string());
const recordSchema = z.object({
  recordedAt: z.string(),
  wallpaper: z.object({ pictures: z.array(savedPicture), options, exact: z.boolean() }),
  appearance: z.object({ mode: z.enum(['light', 'dark']), options }),
  /** Only what was really changed is put back, so a later choice of the user's own is left alone. */
  changed: z.object({ wallpaper: z.boolean(), appearance: z.boolean() }),
});
type Original = z.infer<typeof recordSchema>;
type SavedPicture = z.infer<typeof savedPicture>;

const hashOf = (file: string): string | null => {
  try {
    return createHash('sha256').update(readFileSync(file)).digest('hex');
  } catch {
    return null;
  }
};

/** The desktop as it was before the first change. Written once, and removed after it is put back. */
export class OriginalStore {
  private readonly file: string;
  private readonly copies: string;
  private current: Original | null;

  constructor(
    folder: string,
    /** Our own drawings. Finding one of these on screen says nothing about what the user had. */
    private readonly ownPictures: string,
  ) {
    this.file = path.join(folder, 'original.json');
    this.copies = path.join(folder, 'original');
    this.current = this.load();
  }

  get summary(): { recordedAt: string; canRestoreWallpaper: boolean } | null {
    if (!this.current) return null;
    const { recordedAt, wallpaper } = this.current;
    const kept = wallpaper.pictures.every((p) => p.kind === 'colour' || (p.kind === 'file' && (p.copy !== null || existsSync(p.file))));
    return { recordedAt, canRestoreWallpaper: wallpaper.exact && wallpaper.pictures.length > 0 && kept };
  }

  /** Records what is on screen now, unless that was done already. Throws when it cannot be read. */
  async record(system: DesktopSystem, now = new Date()): Promise<void> {
    if (this.current) return;
    const wallpaper = await system.getWallpaper();
    const appearance = await system.getAppearance();
    const folder = path.join(this.copies, fileTime(now));
    const pictures = wallpaper.pictures.map((picture, index) => this.keep(picture, folder, index));
    const ours = wallpaper.pictures.some((picture) => this.isOurs(picture));
    this.save({
      recordedAt: now.toISOString(),
      wallpaper: { pictures, options: wallpaper.options, exact: wallpaper.exact && !ours },
      appearance,
      changed: { wallpaper: false, appearance: false },
    });
  }

  markChanged(part: 'wallpaper' | 'appearance'): void {
    if (this.current && !this.current.changed[part]) {
      this.save({ ...this.current, changed: { ...this.current.changed, [part]: true } });
    }
  }

  /** Puts everything back. Returns what the user still has to do by hand, or null. Throws when the system refuses. */
  async restore(system: DesktopSystem): Promise<string | null> {
    const original = this.current;
    if (!original) return null;
    const notes: string[] = [];
    let usedCopy = false;
    if (original.changed.wallpaper) {
      const pictures = original.wallpaper.pictures.map((saved): Picture => {
        if (saved.kind !== 'file') return saved;
        // The source may have been deleted, or replaced: Windows reuses one file name for every wallpaper.
        if (existsSync(saved.file) && (saved.sha256 === null || hashOf(saved.file) === saved.sha256)) return { kind: 'file', file: saved.file };
        if (saved.copy !== null && existsSync(saved.copy)) {
          usedCopy = true;
          return { kind: 'file', file: saved.copy };
        }
        return { kind: 'unknown' };
      });
      await system.setWallpaper({ ...original.wallpaper, pictures });
      if (!original.wallpaper.exact || pictures.some((picture) => picture.kind === 'unknown')) {
        notes.push('Your earlier wallpaper is one that apps cannot put back. Choose it again in the system wallpaper settings.');
      }
    }
    if (original.changed.appearance) {
      await system.setAppearance(original.appearance);
      if (original.appearance.options['auto']) {
        notes.push('Light and dark mode used to switch by itself. If it no longer does, choose Auto again in the system appearance settings.');
      }
    }
    // A copy that is now the wallpaper has to stay where it is.
    if (!usedCopy) this.removeCopies(original);
    rmSync(this.file, { force: true });
    this.current = null;
    return notes.join(' ') || null;
  }

  private isOurs(picture: Picture): boolean {
    return picture.kind === 'file' && isInside(this.ownPictures, picture.file);
  }

  private keep(picture: Picture, folder: string, index: number): SavedPicture {
    if (picture.kind !== 'file') return picture;
    if (this.isOurs(picture)) return { kind: 'unknown' };
    const sha256 = hashOf(picture.file);
    if (sha256 === null) return { ...picture, copy: null, sha256 };
    const copy = path.join(folder, `${index}${path.extname(picture.file)}`);
    try {
      mkdirSync(folder, { recursive: true });
      copyFileSync(picture.file, copy);
      return { ...picture, copy, sha256 };
    } catch {
      return { ...picture, copy: null, sha256 };
    }
  }

  private removeCopies(original: Original): void {
    for (const picture of original.wallpaper.pictures) {
      if (picture.kind === 'file' && picture.copy && isInside(this.copies, picture.copy)) rmSync(picture.copy, { force: true });
    }
  }

  private save(next: Original): void {
    writeAtomic(this.file, `${JSON.stringify(next, null, 2)}\n`);
    this.current = next;
  }

  private load(): Original | null {
    try {
      return recordSchema.parse(JSON.parse(readFileSync(this.file, 'utf8')));
    } catch {
      return null;
    }
  }
}
