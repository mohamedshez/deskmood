import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { fileTime, isInside, writeAtomic } from '../files';
import { macFitSchema, picture, type Appearance, type DesktopSystem, type Picture, type Wallpaper } from '../os/types';
import { messageOf } from '../result';
import { readSaved } from '../settings/saved-file';
import type { Drawing } from './drawings';
import { resolution } from './layout';
import { displays, WallpaperControl } from './wallpaper-control';

const savedPicture = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file'), file: z.string(), macFit: macFitSchema.optional(), copy: z.string().nullable(), sha256: z.string().nullable() }),
  z.object({ kind: z.literal('colour') }),
  z.object({ kind: z.literal('unknown') }),
]);
const options = z.record(z.string(), z.string());
const recordSchema = z.object({
  recordedAt: z.string(),
  /** `screens` names the display of each picture. Older records, and systems with one picture, do not have it. */
  wallpaper: z.object({ pictures: z.array(savedPicture), screens: z.array(z.string()).optional(), options, exact: z.boolean() }),
  appearance: z.object({ mode: z.enum(['light', 'dark']), options }),
  /** Only what was really changed is put back, so a later choice of the user's own is left alone. */
  changed: z.object({ wallpaper: z.boolean(), appearance: z.boolean() }),
  /** True when the wallpaper was put back, except on the displays still listed, which were not connected. */
  waiting: z.boolean().optional(),
  /** The user's own pictures that were put on by us. Older records do not know them. */
  painted: z.array(z.string()).optional(),
});
type Original = z.infer<typeof recordSchema>;
type SavedWallpaper = Original['wallpaper'];
type SavedPicture = z.infer<typeof savedPicture>;
type Part = keyof Original['changed'];

const CANNOT_PUT_BACK = 'Your earlier wallpaper is one that apps cannot put back. Choose it again in the system wallpaper settings.';
const NOT_CONNECTED = 'A display that is not connected gets its earlier wallpaper back when you connect it again.';
const AUTO_MODE = 'Light and dark mode used to switch by itself. If it no longer does, choose Auto again in the system appearance settings.';

const hashOf = (file: string): string | null => {
  try {
    return createHash('sha256').update(readFileSync(file)).digest('hex');
  } catch {
    return null;
  }
};

/** The pictures of some displays. Without named displays there is nothing to choose from, so all of them stay. */
const only = <W extends { pictures: unknown[]; screens?: string[] | undefined }>(wallpaper: W, wanted: (screen: string) => boolean): W => {
  const { pictures, screens } = wallpaper;
  if (!screens) return wallpaper;
  return { ...wallpaper, pictures: pictures.filter((_, index) => wanted(screens[index] ?? '')), screens: screens.filter(wanted) };
};

/** Older Windows builds saved a single picture and its desktop-wide fit settings.
 * Give that restore point explicit targets before filtering out newer manual choices. */
function identifyShared(saved: SavedWallpaper, found: Wallpaper): SavedWallpaper {
  const [first] = saved.pictures;
  if (saved.screens || !found.screens?.length || saved.pictures.length !== 1 || !first || !('style' in saved.options)) return saved;
  return { ...saved, screens: found.screens, pictures: found.screens.map(() => first) };
}

/** Whether a mode is the recorded one. Switching by itself can be left out, because no app can turn that on. */
const isSameMode = (now: Appearance, recorded: Appearance, withAuto: boolean): boolean =>
  now.mode === recorded.mode && Object.entries(recorded.options).every(([name, value]) => (name === 'auto' && !withAuto) || now.options[name] === value);

/** The desktop as it was before the first change. Removed after it is put back. */
export class OriginalStore {
  private readonly file: string;
  private readonly copies: string;
  private current: Original | null = null;
  /** True while a record exists that cannot be opened. Nothing may be changed or written over it then. */
  private unopened = false;
  private readonly controlFile: string;

  constructor(
    folder: string,
    /** Our own drawings. Finding one of these on screen says nothing about what the user had. */
    private readonly ownPictures: string,
    private readonly onProblem: (problem: string | null) => void = () => undefined,
  ) {
    this.file = path.join(folder, 'original.json');
    this.controlFile = path.join(folder, 'wallpaper-control.json');
    this.copies = path.join(folder, 'original');
    this.load();
  }

  /** What can be put back now, or null when that is nothing. */
  get summary(): { recordedAt: string; canRestoreWallpaper: boolean } | null {
    if (!this.current || (this.waiting && !this.current.changed.appearance)) return null;
    const { recordedAt, wallpaper } = this.current;
    const kept = wallpaper.pictures.every((p) => p.kind === 'colour' || (p.kind === 'file' && (p.copy !== null || existsSync(p.file))));
    return { recordedAt, canRestoreWallpaper: wallpaper.exact && wallpaper.pictures.length > 0 && kept };
  }

  /** True when only displays that were not connected still have to get their wallpaper back. */
  get waiting(): boolean {
    return this.current?.waiting ?? false;
  }

  /** Records what is on screen now, unless that was done already. Throws when it cannot be read. */
  async record(system: DesktopSystem, now = new Date()): Promise<void> {
    this.mustBeOpen();
    if (this.current) return;
    const wallpaper = await system.getWallpaper();
    const appearance = await system.getAppearance();
    this.save({
      recordedAt: now.toISOString(),
      wallpaper: this.savedWallpaper(wallpaper, now),
      appearance,
      changed: { wallpaper: false, appearance: false },
    });
  }

  /** Record before asking the OS for permission. Recheck the picture after any permission dialog. */
  async prepare(system: DesktopSystem, appearance: boolean, now = new Date()): Promise<void> {
    this.mustBeOpen();
    const before = this.current;
    if (!before) return this.record(system, now);
    if (appearance && !before.changed.appearance) this.save({ ...before, appearance: await system.getAppearance() });
  }

  /** Older records know which custom files were used, but not which one was last. */
  private manualScreens(control: WallpaperControl, found: Wallpaper, before: Original): Set<string> {
    if (before.wallpaper.screens && !found.screens) {
      throw new Error('The system could not identify your displays. Try again when they are connected.');
    }
    return control.inspect(found, (screen, shown) => {
      if (!before.changed.wallpaper || !before.painted || (before.wallpaper.screens && !before.wallpaper.screens.includes(screen))) return false;
      return shown.kind !== 'file' || (!this.isOurs(shown) && !before.painted.includes(shown.file));
    });
  }

  /** A manual picture becomes the new restore point only when the user explicitly replaces it. */
  async applyWallpaper(system: DesktopSystem, source: string | Drawing, automatic: boolean): Promise<boolean> {
    const before = this.current;
    if (!before) throw new Error('The original desktop has not been recorded.');
    const control = new WallpaperControl(this.controlFile);
    const found = await system.getWallpaper();
    const manual = this.manualScreens(control, found, before);
    const targets = displays(found).filter((screen) => !automatic || !manual.has(screen));
    if (!targets.length) {
      control.save([]);
      return false;
    }

    const { file, bySize, spanned } = typeof source === 'string' ? { file: source } : source;
    const files = targets.map((screen) => {
      if (!bySize) return file;
      const size = found.sizes?.get(screen);
      const drawn = size && bySize.get(resolution(size));
      if (!drawn) throw new Error('The displays changed while drawing. Try applying the look again.');
      return drawn;
    });
    const now = new Date();
    const previous = before.wallpaper;
    let wallpaper = before.changed.wallpaper ? this.withNewDisplays(identifyShared(previous, found), found, now) : this.savedWallpaper(found, now);
    if (!automatic && manual.size && before.changed.wallpaper) {
      if (!found.screens) wallpaper = this.savedWallpaper(found, now);
      else {
        const chosen = this.savedWallpaper(only(found, (screen) => manual.has(screen)), now, wallpaper.pictures.length);
        const pictures = wallpaper.pictures.map((saved, index) => {
          const screen = wallpaper.screens?.[index];
          return (screen && chosen.pictures[chosen.screens?.indexOf(screen) ?? -1]) || saved;
        });
        wallpaper = { ...wallpaper, pictures, exact: wallpaper.exact && chosen.exact };
      }
    }
    if (wallpaper !== previous) {
      const startsAnew = !before.changed.appearance && (!before.changed.wallpaper || this.waiting);
      this.save({ ...before, recordedAt: startsAnew ? now.toISOString() : before.recordedAt, wallpaper });
      this.removeCopies(previous.pictures, wallpaper.pictures);
    }
    this.markChanged('wallpaper', file);
    const next = picture(file);
    if (spanned) next.options = { fit: 'spanned' };
    if (found.screens) {
      next.screens = targets;
      next.pictures = files.map((name) => ({ kind: 'file', file: name }));
    }
    await system.setWallpaper(next);
    control.save(targets, files);
    return true;
  }

  /** `file` is the picture that is about to be put on, when the part is the wallpaper. */
  markChanged(part: Part, file?: string): void {
    if (!this.current) return;
    const waiting = this.waiting && part !== 'wallpaper';
    const painted = file === undefined ? this.current.painted : this.withPainted(this.current, file);
    if (this.current.changed[part] && waiting === this.waiting && painted === this.current.painted) return;
    this.save({ ...this.current, changed: { ...this.current.changed, [part]: true }, waiting, painted });
  }

  private withPainted({ painted, changed }: Original, file: string): string[] | undefined {
    // An older version may have put on pictures that it did not write down.
    if (!painted && changed.wallpaper) return painted;
    if (painted && (painted.includes(file) || isInside(this.ownPictures, file))) return painted;
    return [...(painted ?? []), ...(isInside(this.ownPictures, file) ? [] : [file])];
  }

  /** After a refusal: a part that is still as recorded was not changed, so there is nothing to put back. */
  async unmarkSame(part: Part, system: DesktopSystem): Promise<void> {
    if (!this.current?.changed[part]) return;
    const isSame = part === 'wallpaper' ? await this.hasRecordedWallpaper(system) : await this.hasRecordedMode(system, true);
    if (isSame) this.save({ ...this.current, changed: { ...this.current.changed, [part]: false } });
  }

  /** Puts everything back. Returns what the user still has to do by hand, or null. Throws when the system refuses. */
  async restore(system: DesktopSystem): Promise<string | null> {
    this.mustBeOpen();
    const notes: string[] = [];
    if (this.current?.changed.wallpaper) {
      notes.push(...((await this.restoreWallpaper(system, this.current)) ?? []));
      if (this.waiting) notes.push(NOT_CONNECTED);
    }
    const note = await this.restoreAppearance(system);
    if (note) notes.push(note);
    this.forgetWhenDone();
    return notes.join(' ') || null;
  }

  /** Puts only light or dark mode back. Returns what the user still has to do by hand, or null. */
  async restoreAppearance(system: DesktopSystem): Promise<string | null> {
    this.mustBeOpen();
    if (!this.current?.changed.appearance) return null;
    const { appearance } = this.current;
    try {
      await system.setAppearance(appearance);
    } catch (error) {
      if (!(await this.hasRecordedMode(system, false))) throw error;
    }
    this.save({ ...this.current, changed: { ...this.current.changed, appearance: false } });
    this.forgetWhenDone();
    return appearance.options['auto'] ? AUTO_MODE : null;
  }

  /** Puts the wallpaper back on displays that were away during `restore`. Answers null when none of them is here. */
  async resume(system: DesktopSystem): Promise<{ note: string | null } | null> {
    if (!this.current || !this.waiting) return null;
    const notes = await this.restoreWallpaper(system, this.current);
    if (!notes) return null;
    if (this.waiting) notes.push(NOT_CONNECTED);
    this.forgetWhenDone();
    return { note: notes.join(' ') || null };
  }

  /** Restore only connected displays still showing the wallpaper we put there. */
  private async restoreWallpaper(system: DesktopSystem, original: Original): Promise<string[] | null> {
    const control = new WallpaperControl(this.controlFile);
    const now = await system.getWallpaper();
    const wallpaper = identifyShared(original.wallpaper, now);
    const manual = this.manualScreens(control, now, original);
    const isHere = (screen: string) => !now.screens || now.screens.includes(screen);
    const returned = only(wallpaper, isHere);
    const here = manual.has('') ? { ...returned, pictures: [] } : only(returned, (screen) => !manual.has(screen));
    const away = wallpaper.screens ? only(wallpaper, (screen) => !isHere(screen)) : { ...wallpaper, pictures: [] };
    const waiting = away.pictures.length > 0;
    if (returned.pictures.length === 0 && waiting) {
      if (!original.waiting) this.save({ ...original, waiting });
      return null;
    }

    const pictures = here.pictures.map((saved): SavedPicture => {
      if (saved.kind !== 'file') return saved;
      // The source may have been deleted, or replaced: Windows reuses one file name for every wallpaper.
      if (existsSync(saved.file) && (saved.sha256 === null || hashOf(saved.file) === saved.sha256)) return { ...saved, copy: null };
      return saved.copy !== null && existsSync(saved.copy) ? { ...saved, file: saved.copy, copy: null } : { kind: 'unknown' };
    });
    if (pictures.length > 0) {
      const restored = pictures.map((p): Picture => {
        if (p.kind !== 'file') return p;
        return { kind: 'file', file: p.file, ...(p.macFit && { macFit: p.macFit }) };
      });
      await system.setWallpaper({ ...here, pictures: restored });
    }
    control.save(displays(returned).filter((screen) => !manual.has(screen)));
    // Saved at once, so trying again after a later step failed does not undo what the user chose meanwhile.
    this.save({ ...original, wallpaper: waiting ? away : { ...here, pictures }, changed: { ...original.changed, wallpaper: waiting }, waiting });
    // A copy that is now the wallpaper has to stay where it is.
    const kept = only(now, (screen) => manual.has(screen));
    this.removeCopies(returned.pictures, [...pictures, ...away.pictures], manual.size ? kept.pictures : []);
    if (pictures.length === 0) return [];
    return !here.exact || pictures.some((picture) => picture.kind === 'unknown') ? [CANNOT_PUT_BACK] : [];
  }

  private forgetWhenDone(): void {
    if (!this.current || this.current.changed.wallpaper || this.current.changed.appearance) return;
    this.removeCopies(this.current.wallpaper.pictures, []);
    rmSync(this.file, { force: true });
    this.current = null;
  }

  private async hasRecordedMode(system: DesktopSystem, withAuto: boolean): Promise<boolean> {
    const recorded = this.current?.appearance;
    const now = await system.getAppearance().catch(() => null);
    return Boolean(recorded && now && isSameMode(now, recorded, withAuto));
  }

  private async hasRecordedWallpaper(system: DesktopSystem): Promise<boolean> {
    const recorded = this.current?.wallpaper;
    const now = await system.getWallpaper().catch(() => null);
    if (!recorded || !now || now.pictures.length !== recorded.pictures.length) return false;
    if (JSON.stringify([now.screens, now.options]) !== JSON.stringify([recorded.screens, recorded.options])) return false;
    // The content counts too, because Windows reuses one file name for every wallpaper.
    return recorded.pictures.every((saved, index) => {
      const shown = now.pictures[index];
      if (saved.kind !== 'file' || shown?.kind !== 'file') return saved.kind === 'colour' && shown?.kind === 'colour';
      return shown.file === saved.file && hashOf(shown.file) === saved.sha256 &&
        (!saved.macFit || JSON.stringify(shown.macFit) === JSON.stringify(saved.macFit));
    });
  }

  /** Adds the displays that are not in the record. They were not painted yet, so they still show what the user had. */
  private withNewDisplays(recorded: SavedWallpaper, found: Wallpaper, now: Date): SavedWallpaper {
    const known = recorded.screens ?? this.displaysOf(recorded, found);
    if (!found.screens || !known) return recorded;
    const added = this.savedWallpaper(only(found, (screen) => !known.includes(screen)), now, recorded.pictures.length);
    if (added.pictures.length === 0) return recorded.screens ? recorded : { ...recorded, screens: known };
    return {
      ...recorded,
      pictures: [...recorded.pictures, ...added.pictures],
      screens: [...known, ...(added.screens ?? [])],
      exact: recorded.exact && added.exact,
    };
  }

  /** The displays of a record that does not name them: those showing our drawings, or else all, if their number fits. */
  private displaysOf({ pictures }: SavedWallpaper, { pictures: shown, screens = [] }: Wallpaper): string[] | null {
    const painted = screens.filter((_, index) => shown[index] && this.isOurs(shown[index]));
    return [painted, screens].find((some) => some.length === pictures.length) ?? null;
  }

  private savedWallpaper(found: Wallpaper, now: Date, firstIndex = 0): SavedWallpaper {
    const folder = path.join(this.copies, fileTime(now));
    return {
      pictures: found.pictures.map((picture, index) => this.keep(picture, folder, firstIndex + index)),
      ...(found.screens && { screens: found.screens }),
      options: found.options,
      exact: found.exact && !found.pictures.some((picture) => this.isOurs(picture)),
    };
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

  /** Removes the copies of some pictures, except those that other pictures still need. */
  private removeCopies(pictures: SavedPicture[], needed: SavedPicture[], manual: Picture[] = []): void {
    const stay = needed.flatMap((p) => (p.kind === 'file' ? [p.file, p.copy] : []));
    for (const picture of manual) if (picture.kind === 'file') stay.push(picture.file);
    for (const picture of pictures) {
      if (picture.kind === 'file' && picture.copy && !stay.includes(picture.copy) && isInside(this.copies, picture.copy)) rmSync(picture.copy, { force: true });
    }
  }

  private save(next: Original): void {
    writeAtomic(this.file, `${JSON.stringify(next, null, 2)}\n`);
    this.current = next;
  }

  /** Tries a record that could not be opened again, and throws when it still cannot be. */
  private mustBeOpen(): void {
    if (!this.unopened) return;
    this.load();
    if (this.unopened) throw new Error('The record of your earlier desktop could not be opened.');
  }

  private load(): void {
    const again = this.unopened;
    this.unopened = false;
    let text: string | null;
    try {
      text = readSaved(this.file);
    } catch (error) {
      this.unopened = true;
      this.onProblem(`The record of your earlier desktop could not be opened, so looks cannot change the desktop for now. ${messageOf(error)}`);
      return;
    }
    try {
      if (text !== null) this.current = recordSchema.parse(JSON.parse(text));
    } catch {
      return this.setAside();
    }
    if (again) this.onProblem(null);
  }

  private setAside(): void {
    const name = `original.damaged-${fileTime(new Date())}.json`;
    const problem = `The record of your earlier desktop was damaged, so it cannot be put back. Copies of your earlier pictures may be in ${this.copies}.`;
    try {
      renameSync(this.file, path.join(path.dirname(this.file), name));
      this.onProblem(`${problem} The damaged record is kept in the data folder as ${name}.`);
    } catch (error) {
      this.unopened = true;
      this.onProblem(`${problem} The damaged record could not be moved aside, so looks cannot change the desktop for now. ${messageOf(error)}`);
    }
  }
}
