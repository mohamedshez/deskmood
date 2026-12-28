import {
  allLooks,
  defaultSettings,
  findLook,
  resolveEffects,
  type AppState,
  type Capability,
  type DeskmoodApi,
  type Platform,
  type Result,
  type Settings,
  type Snapshot,
} from '@deskmood/core';
import { applyPatch } from './patch';
import { HARDWARE, exampleHardware, type Hardware } from './preview-hardware';
import { exampleRules } from './rules';
import { version } from '../../package.json';

/**
 * Stands in for the main process while the pages are worked on in a browser. Never part of the built app.
 * Address options: ?platform=windows, ?scene=first-run, ?scene=fresh, ?scene=limited, ?look=ferry, ?arranging=1,
 * ?hardware=intel, amd, virtual or many
 */

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const done: Result = { ok: true, value: undefined };
const GIB = 1024 ** 3;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const OS_NAME: Record<Platform, string> = { macos: 'macOS 27.2', windows: 'Windows 11', linux: 'Ubuntu 26.04 LTS' };

const capabilities = (limited: boolean): Capability[] => [
  { id: 'wallpaper', label: 'Wallpaper', state: 'ready', detail: 'Set on every screen.' },
  { id: 'appearance', label: 'Light and dark', state: 'ready', detail: 'Can follow the look you apply.' },
  { id: 'widgets', label: 'Widgets', state: 'ready', detail: 'Drawn above the wallpaper.' },
  limited
    ? { id: 'click-through', label: 'Click-through', state: 'limited', detail: 'Wayland decides where widgets go, so they cannot be placed by hand.' }
    : { id: 'click-through', label: 'Click-through', state: 'ready', detail: 'Clicks can pass through widgets.' },
  {
    id: 'temperatures',
    label: 'Temperatures',
    state: limited ? 'unavailable' : 'limited',
    detail: limited ? 'This computer does not report any.' : 'Not every part reports one.',
  },
  limited
    ? { id: 'gpu', label: 'Graphics use', state: 'unavailable', detail: 'The graphics driver does not report how busy it is.' }
    : { id: 'gpu', label: 'Graphics use', state: 'ready', detail: 'Reported by the graphics driver.' },
  limited
    ? { id: 'battery', label: 'Battery', state: 'unavailable', detail: 'This computer has no battery.' }
    : { id: 'battery', label: 'Battery', state: 'ready', detail: 'Charge and power source.' },
  { id: 'launch-at-login', label: 'Open at login', state: 'ready', detail: 'Can be turned on in Settings.' },
];

function exampleSettings(scene: string | null, look: string): Settings {
  const plain = defaultSettings();
  if (scene === 'first-run') return plain;
  if (scene === 'fresh') return { ...plain, welcomed: true };
  return applyPatch(
    { ...plain, activeLookId: look },
    {
      welcomed: true,
      favourites: ['night-mail', 'ferry', 'sherbet', 'marshal'],
      customLooks: [
        { id: 'custom-1', name: 'Sunday kit', mode: 'light', base: '#F4E9D0', stripes: ['#0E5C4A', '#E3A21A'], pattern: 'hoops', position: 0.5, scale: 1 },
      ],
      widgets: { clock: { enabled: true }, system: { enabled: true, opacity: 0.9 }, note: { enabled: true } },
      sounds: { enabled: true, cues: { hourly: { enabled: true, voice: 'bell' }, 'timer-done': { enabled: true } } },
      note: 'Send the drawings to the print shop.\nCall back about the van.',
      rules: exampleRules('macos').slice(0, 2),
    },
  );
}

function makeSnapshot(at: number, limited: boolean, hardware: Hardware, platform: Platform): Snapshot {
  const t = at / 1000;
  const wave = (speed: number, low: number, high: number) =>
    low + ((Math.sin(t / speed) + Math.sin(t / (speed * 2.7)) + 2) / 4) * (high - low);
  return {
    at,
    ...exampleHardware(hardware, platform, wave),
    memory: { usedBytes: wave(40, 14, 17) * GIB, totalBytes: 32 * GIB },
    disks: [
      { name: 'Main disk', usedBytes: 612e9, totalBytes: 994e9 },
      { name: 'Archive', usedBytes: 1.71e12, totalBytes: 2e12 },
    ],
    network: { downBytesPerSecond: wave(5, 2e4, 4.6e6), upBytesPerSecond: wave(9, 1e4, 6.4e5) },
    battery: limited ? null : { percent: 78, charging: false, onBattery: true },
    uptimeSeconds: 273_840 + Math.round(t % 1000),
  };
}

export function createPreviewApi(options: URLSearchParams): DeskmoodApi {
  const scene = options.get('scene');
  const limited = scene === 'limited';
  const asked = options.get('platform');
  const platform: Platform = asked === 'windows' || asked === 'linux' ? asked : 'macos';
  const hardware = HARDWARE.find((h) => h === options.get('hardware')) ?? (limited ? 'virtual' : 'intel');
  const listeners = new Set<(state: AppState) => void>();

  let settings = exampleSettings(scene, options.get('look') ?? 'marshal');
  let timer: AppState['timer'] = null;
  let arranging = options.get('arranging') === '1';
  let original: AppState['original'] = settings.activeLookId
    ? { recordedAt: '2026-12-03T14:20:00.000Z', canRestoreWallpaper: true }
    : null;
  let problem: string | null = limited ? 'The wallpaper could not be set on the second screen.' : null;

  const current = (): AppState => {
    const facts = { now: new Date(), apps: ['Finder', 'Notes'], onBattery: !limited, cpuPercent: 30, idleMinutes: 0 };
    const effects = resolveEffects(settings, facts);
    return {
      version,
      platform,
      osName: OS_NAME[platform],
      settings,
      effects,
      currentLook: findLook(effects.lookId ?? settings.activeLookId, settings.customLooks) ?? null,
      capabilities: capabilities(limited),
      original,
      timer,
      arranging,
      dataFolder: '/example/Deskmood',
      problem,
    };
  };
  const changed = (): Result => {
    const state = current();
    for (const listener of listeners) listener(state);
    return done;
  };

  return {
    getState: async () => current(),
    async updateSettings(patch) {
      await wait(60);
      settings = applyPatch(settings, patch);
      return changed();
    },
    async applyLook(id) {
      await wait(120);
      if (!allLooks(settings.customLooks).some((l) => l.id === id)) return { ok: false, error: 'That look no longer exists.' };
      settings = { ...settings, activeLookId: id };
      original ??= { recordedAt: new Date().toISOString(), canRestoreWallpaper: true };
      problem = null;
      return changed();
    },
    async choosePicture() {
      settings = { ...settings, picture: '/example/harbour.jpg' };
      changed();
      return ok(true);
    },
    async saveWallpaper() {
      return ok(false);
    },
    async applyGalleryPhoto(id) {
      settings = { ...settings, picture: `/gallery/${id}.jpg` };
      changed();
      return ok(true);
    },
    async clearPicture() {
      settings = { ...settings, picture: null };
      return changed();
    },
    dismissSettingsWarning: async () => done,
    async restoreOriginal() {
      settings = { ...settings, activeLookId: null, picture: null };
      original = null;
      return changed();
    },
    async setArranging(on) {
      arranging = on;
      return changed();
    },
    async resetWidgetPosition(id) {
      settings = applyPatch(settings, { widgets: { [id]: { x: null, y: null } } });
      return changed();
    },
    async startTimer(minutes) {
      timer = { endsAt: Date.now() + minutes * 60_000, minutes };
      return changed();
    },
    async stopTimer() {
      timer = null;
      return changed();
    },
    listApps: async () => ok(['Finder', 'Mail', 'Music', 'Notes', 'zoom.us']),
    saveBackup: async () => ok('/example/deskmood-backup.json'),
    readBackup: async () =>
      ok({ token: 'example', createdAt: '2026-12-20T09:15:00.000Z', appVersion: version, customLooks: 2, rules: 3, widgetsOn: 1 }),
    async restoreBackup() {
      settings = { ...settings, rules: exampleRules(platform) };
      return changed();
    },
    getReport: async () =>
      ok(`Deskmood ${version}\n${OS_NAME[platform]}\n\n${capabilities(limited).map((c) => `${c.label}: ${c.state}. ${c.detail}`).join('\n')}`),
    saveReport: async () => ok('/example/deskmood-report.txt'),
    async checkForUpdate() {
      await wait(400);
      if (limited) return { ok: false, error: 'Could not reach the download page. Check your connection and try again.' };
      return ok({ current: version, latest: '0.2.0', newer: true, pageUrl: '', asset: { name: 'Deskmood-mac-apple-silicon.dmg', bytes: 118e6 } });
    },
    async downloadUpdate() {
      await wait(800);
      return ok('/example/Deskmood-mac-apple-silicon.dmg');
    },
    openDataFolder: async () => done,
    openLink: async () => done,
    quit: async () => {},
    onState(listener) {
      listeners.add(listener);
      setTimeout(() => listener(current()), 0);
      return () => void listeners.delete(listener);
    },
    onSnapshot(listener) {
      const now = Date.now();
      for (let ago = 120; ago >= 0; ago -= 2) listener(makeSnapshot(now - ago * 1000, limited, hardware, platform));
      const ticking = setInterval(() => listener(makeSnapshot(Date.now(), limited, hardware, platform)), 2000);
      return () => clearInterval(ticking);
    },
    onRenderRequest: () => () => {},
    finishRender: () => {},
    onSound: () => () => {},
  };
}
