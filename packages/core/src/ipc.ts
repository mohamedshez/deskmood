import type { GalleryId } from './gallery';
import type { Effects } from './rules';
import type { Cue, Look, Settings, SoundEvent, WidgetId } from './schema';

/**
 * The contract between the desktop main process and its interface.
 * The preload script exposes `DeskmoodApi` as `window.deskmood`. Nothing else crosses the boundary.
 */

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

export type Platform = 'macos' | 'windows' | 'linux';

/** What the computer says about its processor. null means it does not report that figure. */
export type Processor = {
  model: string;
  vendor: string | null;
  /** Real cores. Threads are what the system shows as processors. */
  cores: number | null;
  threads: number;
  /** Only for processors that mix two kinds of core. */
  coreKinds: { performance: number; efficiency: number } | null;
  baseMhz: number | null;
  /** Average speed over all threads now. */
  mhz: number | null;
  /** The largest shared cache. */
  cacheBytes: number | null;
  percent: number | null;
  /** Use of each thread, in the order the system lists them. */
  threadPercents: number[];
  temperature: number | null;
};

export type Graphics = {
  model: string;
  vendor: string | null;
  kind: 'built-in' | 'separate' | 'virtual' | null;
  driver: string | null;
  /** Memory of its own, not what it borrows from the computer. */
  memoryBytes: number | null;
  memoryUsedBytes: number | null;
  percent: number | null;
  temperature: number | null;
  fanRpm: number | null;
};

/** One figure per part. null means this computer does not report it. */
export type Snapshot = {
  at: number;
  cpu: Processor;
  memory: { usedBytes: number; totalBytes: number };
  gpus: Graphics[];
  disks: { name: string; usedBytes: number; totalBytes: number }[];
  network: { downBytesPerSecond: number | null; upBytesPerSecond: number | null };
  battery: { percent: number; charging: boolean; onBattery: boolean } | null;
  uptimeSeconds: number;
};

export type Capability = {
  id: 'wallpaper' | 'appearance' | 'widgets' | 'click-through' | 'temperatures' | 'gpu' | 'battery' | 'launch-at-login';
  label: string;
  state: 'ready' | 'limited' | 'unavailable';
  /** One plain sentence. Always filled in. */
  detail: string;
};

export type AppState = {
  version: string;
  platform: Platform;
  osName: string;
  settings: Settings;
  effects: Effects;
  /** The look on screen now: the rule's choice, else the user's, else null. */
  currentLook: Look | null;
  capabilities: Capability[];
  /** Whether there is an original desktop recorded that can be put back. */
  original: { recordedAt: string; canRestoreWallpaper: boolean } | null;
  timer: { endsAt: number; minutes: number } | null;
  arranging: boolean;
  dataFolder: string;
  /** Last problem worth telling the user about, or null. */
  problem: string | null;
  canDismissSettingsWarning?: boolean;
};

export type BackupPreview = {
  token: string;
  createdAt: string;
  appVersion: string;
  customLooks: number;
  rules: number;
  widgetsOn: number;
};

export type UpdateInfo = {
  current: string;
  latest: string;
  newer: boolean;
  pageUrl: string;
  /** The installer for this computer, when the release has one. */
  asset: { name: string; bytes: number } | null;
};

export type RenderRequest = {
  id: string;
  look: Look;
  width: number;
  height: number;
  tiles?: { x: number; y: number; width: number; height: number }[];
};
export type SoundRequest = { event: SoundEvent; cue: Cue; volume: number };

/** A shallow patch. Nested objects in `widgets`, `sounds` and `apply` are merged; arrays are replaced. */
export type SettingsPatch = {
  [K in keyof Omit<Settings, 'version' | 'activeLookId' | 'widgets' | 'sounds' | 'apply' | 'picture'>]?: Settings[K];
} & {
  widgets?: { [W in WidgetId]?: Partial<Settings['widgets'][W]> };
  sounds?: Partial<Omit<Settings['sounds'], 'cues'>> & { cues?: { [E in SoundEvent]?: Partial<Cue> } };
  apply?: Partial<Settings['apply']>;
};

export interface DeskmoodApi {
  getState(): Promise<AppState>;
  updateSettings(patch: SettingsPatch): Promise<Result>;

  /** Applies a look using the `apply` settings. Records the original desktop first. */
  applyLook(lookId: string): Promise<Result>;
  /** Opens a file picker, then uses that picture as the wallpaper. ok with false when cancelled. */
  choosePicture(): Promise<Result<boolean>>;
  saveWallpaper(id: GalleryId | null, preset: string): Promise<Result<boolean>>;
  applyGalleryPhoto(id: GalleryId): Promise<Result<boolean>>;
  /** Stops using the picture and goes back to the drawn wallpaper. */
  clearPicture(): Promise<Result>;
  /** Puts back the wallpaper and appearance recorded before the first change, and clears the active look. */
  dismissSettingsWarning(): Promise<Result>;
  restoreOriginal(): Promise<Result>;

  /** While arranging, widgets can be dragged and show an outline. */
  setArranging(on: boolean): Promise<Result>;
  resetWidgetPosition(id: WidgetId): Promise<Result>;
  startTimer(minutes: number): Promise<Result>;
  stopTimer(): Promise<Result>;

  /** Names of running programs, for the rule editor. Sorted, no duplicates. */
  listApps(): Promise<Result<string[]>>;

  /** ok with null when cancelled, otherwise the path written. */
  saveBackup(): Promise<Result<string | null>>;
  /** Opens a file and checks it. Changes nothing. ok with null when cancelled. */
  readBackup(): Promise<Result<BackupPreview | null>>;
  /** Restores a backup already checked by readBackup. Saves a "before restore" copy first. */
  restoreBackup(token: string): Promise<Result>;

  /** Plain text. Contains no names, notes, paths under the home folder, or app lists. */
  getReport(): Promise<Result<string>>;
  saveReport(): Promise<Result<string | null>>;

  /** The only calls that use the network. */
  checkForUpdate(): Promise<Result<UpdateInfo>>;
  /** Downloads the installer to Downloads, verifies its SHA-256, and shows it in the file manager. Never runs it. */
  downloadUpdate(): Promise<Result<string>>;

  openDataFolder(): Promise<Result>;
  /** Opens the website or repository in the browser. Other addresses are refused. */
  openLink(target: 'site' | 'repo' | 'releases' | 'issues'): Promise<Result>;
  quit(): Promise<void>;

  /** Each returns a function that stops listening. */
  onState(listener: (state: AppState) => void): () => void;
  onSnapshot(listener: (snapshot: Snapshot) => void): () => void;
  /** Control window only: draw the look and answer with finishRender. */
  onRenderRequest(listener: (request: RenderRequest) => void): () => void;
  finishRender(id: string, png: Uint8Array | null): void;
  /** Control window only: play a cue. */
  onSound(listener: (request: SoundRequest) => void): () => void;
}

/** Channel names. One request channel per method keeps validation in one table. */
export const CHANNEL = {
  call: 'deskmood:call',
  state: 'deskmood:state',
  snapshot: 'deskmood:snapshot',
  render: 'deskmood:render',
  rendered: 'deskmood:rendered',
  sound: 'deskmood:sound',
} as const;

declare global {
  interface Window {
    deskmood?: DeskmoodApi;
  }
}
