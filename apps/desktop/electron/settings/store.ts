import { existsSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { defaultSettings, settingsSchema, type Settings } from '@livery/core';
import { fileTime, writeAtomic } from '../files';
import { messageOf } from '../result';

const SAVE_DELAY_MS = 400;

type Options = { onProblem: (problem: string | null) => void; now?: () => Date };

export class SettingsStore {
  readonly file: string;
  private current: Settings;
  private timer: NodeJS.Timeout | null = null;
  private dirty = false;
  /** What went wrong while loading, kept so a later successful save does not hide it. */
  private loadProblem: string | null = null;

  constructor(
    private readonly folder: string,
    private readonly options: Options,
  ) {
    this.file = path.join(folder, 'settings.json');
    this.current = this.load();
    if (this.loadProblem) options.onProblem(this.loadProblem);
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
    try {
      writeAtomic(this.file, `${JSON.stringify(this.current, null, 2)}\n`);
      this.dirty = false;
      this.options.onProblem(this.loadProblem);
    } catch (error) {
      this.options.onProblem(`Your settings could not be saved. ${messageOf(error)}`);
    }
  }

  private load(): Settings {
    if (!existsSync(this.file)) return defaultSettings();
    let text: string;
    try {
      text = readFileSync(this.file, 'utf8');
    } catch (error) {
      this.loadProblem = `Your settings file could not be opened, so the defaults are in use. ${messageOf(error)}`;
      return defaultSettings();
    }
    try {
      return settingsSchema.parse(JSON.parse(text));
    } catch {
      this.loadProblem = this.setAside();
      return defaultSettings();
    }
  }

  private setAside(): string {
    const name = `settings.damaged-${fileTime((this.options.now ?? (() => new Date()))())}.json`;
    try {
      renameSync(this.file, path.join(this.folder, name));
      return `Your settings file was damaged, so the defaults are in use. The damaged file is kept in the data folder as ${name}.`;
    } catch (error) {
      return `Your settings file is damaged and could not be moved aside. ${messageOf(error)}`;
    }
  }
}
