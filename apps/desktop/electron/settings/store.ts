import { copyFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { defaultSettings, settingsSchema, type Settings } from '@deskmood/core';
import { fileTime, writeAtomic } from '../files';
import { messageOf } from '../result';
import { isMissing, readSaved } from './saved-file';

const SAVE_DELAY_MS = 400;

/** Why the saved file is not in use, and the word that goes into its new name. */
const REASONS = { damaged: 'was damaged', unopened: 'could not be opened' } as const;
type Reason = keyof typeof REASONS;

type Options = { onProblem: (problem: string | null) => void; now?: () => Date };

export class SettingsStore {
  readonly file: string;
  // Local desktop state only. Keep it out of exported settings and renderer patches.
  private restoredLook: string | null = null;

  get undoneRuleLook(): string | null {
    return this.restoredLook;
  }

  set undoneRuleLook(id: string | null) {
    if (this.restoredLook === id) return;
    this.restoredLook = id;
    this.set(this.current);
  }

  private current: Settings;
  private timer: NodeJS.Timeout | null = null;
  private dirty = false;
  /** What went wrong while loading, kept so a later successful save does not hide it. */
  private loadProblem: string | null = null;
  /** Set while a file that could not be used is still in its place. Saving would then destroy it. */
  private inTheWay: Reason | null = null;

  constructor(
    private readonly folder: string,
    private readonly options: Options,
  ) {
    this.file = path.join(folder, 'settings.json');
    this.current = this.load();
    if (this.loadProblem) options.onProblem(this.loadProblem);
  }

  private acknowledged = false;

  get warning(): string | null {
    return this.inTheWay || this.acknowledged ? null : this.loadProblem;
  }

  dismissWarning(): void {
    if (!this.warning) return;
    this.acknowledged = true;
    this.options.onProblem(null);
  }

  get value(): Settings {
    return this.current;
  }

  set(next: Settings): void {
    this.current = next;
    this.dirty = true;
    this.timer ??= setTimeout(() => this.flush(), SAVE_DELAY_MS);
  }

  /** Writes now if anything changed. Called by the timer and when quitting. */
  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.dirty) return;
    if (this.inTheWay) this.setAside(this.inTheWay);
    if (this.inTheWay) return this.options.onProblem(this.loadProblem);
    try {
      writeAtomic(this.file, `${JSON.stringify({ ...this.current, undoneRuleLook: this.restoredLook }, null, 2)}\n`);
      this.dirty = false;
      this.options.onProblem(this.warning);
    } catch (error) {
      this.options.onProblem(`Your settings could not be saved. ${messageOf(error)}`);
    }
  }

  /** True when the saved settings could not be used, so the defaults were not the user's choice. */
  get startedOver(): boolean {
    return this.loadProblem !== null;
  }

  private load(): Settings {
    let text: string | null;
    try {
      text = readSaved(this.file);
    } catch {
      this.setAside('unopened');
      return defaultSettings();
    }
    if (text === null) return defaultSettings();
    try {
      const saved = JSON.parse(text);
      const settings = settingsSchema.parse(saved);
      if (typeof saved.undoneRuleLook === 'string') this.restoredLook = saved.undoneRuleLook;
      return settings;
    } catch {
      this.setAside('damaged');
      return defaultSettings();
    }
  }

  /** Gives the file another name, or at least copies it, so that saving cannot destroy it. */
  private setAside(reason: Reason): void {
    const name = `settings.${reason}-${fileTime((this.options.now ?? (() => new Date()))())}.json`;
    const aside = path.join(this.folder, name);
    const problem = `Your settings file ${REASONS[reason]}, so the defaults are in use.`;
    try {
      try {
        renameSync(this.file, aside);
      } catch {
        copyFileSync(this.file, aside);
      }
      this.inTheWay = null;
      this.loadProblem = `${problem} The ${reason === 'damaged' ? 'damaged' : 'old'} file is kept in the data folder as ${name}.`;
    } catch (error) {
      if (isMissing(error)) {
        // Someone else took it away, so there is nothing left that saving could destroy.
        this.inTheWay = null;
        this.loadProblem = problem;
        return;
      }
      this.inTheWay = reason;
      this.loadProblem = `${problem} It could not be moved aside, so changes are not being saved. ${messageOf(error)}`;
    }
  }
}
