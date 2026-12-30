import { rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { writeAtomic } from '../files';
import type { Picture, Wallpaper } from '../os/types';
import { readSaved } from '../settings/saved-file';

// A null entry means the user took over. This must outlive the original desktop record
// so a second rule cannot repaint a picture that the first rule left alone.
const applied = z.object({ file: z.string(), stamp: z.string().nullable() });
const entries = z.array(z.tuple([z.string(), applied.nullable()]));

/** Systems without display IDs set one wallpaper for the whole desktop, including both Ubuntu variants. */
export const displays = (wallpaper: Wallpaper): string[] => wallpaper.screens ?? [''];

/** Detect files replaced in place without reading a large photo into the main process on every change. */
function stamp(file: string): string | null {
  try {
    const { ino, size, mtimeNs } = statSync(file, { bigint: true });
    return `${ino}:${size}:${mtimeNs}`;
  } catch {
    // A missing file alone does not mean someone chose a new picture.
    return null;
  }
}

function matches(expected: z.infer<typeof applied>, picture: Picture): boolean {
  if (picture.kind !== 'file' || path.relative(expected.file, picture.file) !== '') return false;
  const current = stamp(picture.file);
  return current === null || expected.stamp === null || current === expected.stamp;
}

export class WallpaperControl {
  private readonly last: Map<string, z.infer<typeof applied> | null>;

  constructor(private readonly file: string) {
    const saved = readSaved(file);
    this.last = new Map(saved === null ? [] : entries.parse(JSON.parse(saved)));
  }

  /** Compare with the last file per display, even if the new choice is an older Deskmood picture. */
  inspect(found: Wallpaper, legacyChoice: (screen: string, picture: Picture) => boolean): Set<string> {
    const manual = new Set<string>();
    // A previous Windows build tracked a single desktop-wide picture or manual override.
    const shared = this.last.get('');
    if (found.screens?.length && shared !== undefined) {
      for (const screen of found.screens) if (!this.last.has(screen)) this.last.set(screen, shared);
      this.last.delete('');
    }
    for (const [index, screen] of displays(found).entries()) {
      const expected = this.last.get(screen);
      const pictures = found.screens ? found.pictures.slice(index, index + 1) : found.pictures;
      const changed = expected === undefined
        ? pictures.some((p) => legacyChoice(screen, p))
        : !expected || !pictures.length || pictures.some((p) => !matches(expected, p));
      if (changed) {
        manual.add(screen);
        this.last.set(screen, null);
      }
    }
    return manual;
  }

  /** A successful explicit choice takes back control. A restore releases only the screens it restored. */
  save(screens: string[], files?: string[]): void {
    for (const [index, screen] of screens.entries()) {
      const file = files?.[index];
      if (file) this.last.set(screen, { file, stamp: stamp(file) });
      else this.last.delete(screen);
    }
    if (this.last.size) writeAtomic(this.file, JSON.stringify([...this.last]));
    else rmSync(this.file, { force: true });
  }
}
