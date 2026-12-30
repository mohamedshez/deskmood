import path from 'node:path';
import {
  CHANNEL,
  findLook,
  photoWarning,
  resolveEffects,
  type AppState,
  type Effects,
  type Facts,
  type Result,
  type Settings,
  type SoundEvent,
  type WidgetId,
} from '@deskmood/core';
import { app, dialog, nativeImage, nativeTheme, powerMonitor, screen, type BrowserWindow } from 'electron';
import { Backups } from './backup';
import type { Calls, Role } from './calls';
import { describeCapabilities } from './capabilities';
import { Countdown } from './countdown';
import type { LoginItem } from './login';
import { Desktop, SUPERSEDED, type Target } from './look/desktop';
import { Drawings } from './look/drawings';
import { OriginalStore } from './look/original';
import { Renderer } from './look/renderer';
import { soundFor } from './monitor/alerts';
import { readBattery, Snapshots } from './monitor/snapshots';
import { Watch } from './monitor/watch';
import { platform } from './os';
import type { DryRun } from './os/run';
import type { DesktopSystem } from './os/types';
import { outsideCalls } from './outside';
import { done, fail, messageOf, ok } from './result';
import { largestScreen, screenLayout } from './screens';
import { mergeSettings } from './settings/merge';
import { isUsablePicture, pictureTypes } from './settings/picture';
import { SettingsStore } from './settings/store';
import { downloadIdFor, Updates } from './updates';
import { ControlWindow } from './windows/control';
import { Widgets } from './windows/widgets';

const FOLLOW_DELAY_MS = 600;
const SCREENS_DELAY_MS = 1500;
const NO_EFFECTS: Effects = { lookId: null, widgetsHidden: false, soundsMuted: false, activeRules: [] };

type Parts = {
  folder: string;
  osName: string;
  system: DesktopSystem;
  limits: Awaited<ReturnType<DesktopSystem['limits']>>;
  dryRun: DryRun | null;
  login: LoginItem;
  register: (window: BrowserWindow, role: Role) => void;
  stateChanged: (state: AppState) => void;
};

/** Holds what the app knows, and connects the parts to each other. */
export class Controller {
  readonly control: ControlWindow;
  readonly widgets: Widgets;
  readonly renderer: Renderer;
  readonly snapshots: Snapshots;
  readonly drawings: Drawings;
  readonly calls: Calls;
  private readonly store: SettingsStore;
  private readonly original: OriginalStore;
  private readonly desktop: Desktop;
  private readonly watch: Watch;
  private readonly countdown = new Countdown(() => {
    this.play('timer-done');
    this.publish();
  });
  private readonly problems = new Map<string, string>();
  private known: Snapshots['latest'] = null;
  private effects = NO_EFFECTS;
  /** Until the rules have been checked once, showing widgets or a look could be wrong. */
  private rulesChecked = false;
  private arranging = false;
  private publishing = false;
  private followTimer: NodeJS.Timeout | null = null;
  private screensTimer: NodeJS.Timeout | null = null;
  /** True until a display that was connected has been painted. Other display events may follow it at once. */
  private screenAdded = false;

  constructor(private readonly parts: Parts) {
    const { folder, system } = parts;
    this.store = new SettingsStore(folder, { onProblem: (problem) => this.report('settings', problem) });
    this.drawings = new Drawings(path.join(folder, 'wallpapers'));
    this.original = new OriginalStore(folder, this.drawings.folder, (problem) => this.report('original', problem));
    this.renderer = new Renderer((request) => this.control.window.webContents.send(CHANNEL.render, request));
    this.desktop = new Desktop({
      folder,
      system,
      original: this.original,
      drawings: this.drawings,
      render: (look, size) => this.renderer.render(look, size),
      size: largestScreen,
      layout: screenLayout,
    });
    this.snapshots = new Snapshots(platform, () => powerMonitor.isOnBatteryPower(), (snapshot) => {
      const first = this.known === null;
      this.known = snapshot;
      if (this.control.visible) this.control.window.webContents.send(CHANNEL.snapshot, snapshot);
      for (const window of this.widgets.all) window.webContents.send(CHANNEL.snapshot, snapshot);
      if (first) this.publish();
    });
    this.watch = new Watch(
      {
        settings: () => this.settings,
        runningApps: () => system.runningApps(),
        idleSeconds: () => powerMonitor.getSystemIdleTime(),
        onBattery: () => powerMonitor.isOnBatteryPower(),
        batteryPercent: async () => (await readBattery())?.percent ?? null,
      },
      { facts: (facts) => this.useFacts(facts), event: (event) => this.play(event) },
    );
    nativeTheme.themeSource = this.settings.theme;
    this.control = new ControlWindow({
      register: (window) => parts.register(window, 'control'),
      visibilityChanged: () => this.updateSnapshots(),
      keepOnClose: () => this.settings.keepInTray,
      failed: (message) => this.report('window', message),
    });
    this.widgets = new Widgets(parts.register, (id, position) => {
      this.keep({ ...this.settings, widgets: { ...this.settings.widgets, [id]: { ...this.settings.widgets[id], ...position } } });
      this.settle();
    });
    this.calls = this.createCalls();
  }

  get settings(): Settings {
    return this.store.value;
  }

  get state(): AppState {
    return {
      version: app.getVersion(),
      platform,
      osName: this.parts.osName,
      settings: this.settings,
      // A look that was undone is not in use, although its rule still is.
      effects: { ...this.effects, lookId: this.ruleLook?.id ?? null },
      currentLook: this.ruleLook ?? this.userLook,
      capabilities: describeCapabilities({ platform, limits: this.parts.limits, snapshot: this.known, packaged: app.isPackaged }),
      original: this.original.summary,
      timer: this.countdown.value,
      arranging: this.arranging,
      dataFolder: this.parts.folder,
      problem: [...this.problems.values()].at(-1) ?? null,
      canDismissSettingsWarning: this.canDismissSettingsWarning,
    };
  }

  private get canDismissSettingsWarning(): boolean {
    return [...this.problems.keys()].at(-1) === 'settings' && this.store.warning !== null && this.problems.get('settings') === this.store.warning;
  }

  start(): void {
    this.matchLoginItem();
    // Losing the settings is not a request to change the desktop.
    if (this.store.startedOver) this.desktop.accept(this.target);
    this.control.load();
    void this.watch.start().then(() => {
      this.rulesChecked = true;
      this.settle();
      void this.resumeOriginal();
    });
    void this.renderer.ready.then(() => this.play('startup'));
    screen.on('display-added', () => this.screensChanged(true));
    screen.on('display-removed', () => this.screensChanged(false));
    screen.on('display-metrics-changed', () => this.screensChanged(false));
  }

  /** Saves what is waiting to be saved. */
  prepareToQuit(): void {
    this.control.quitting = true;
    this.watch.stop();
    this.snapshots.setWanted(false);
    this.widgets.finishMoves();
    this.store.flush();
  }

  report(area: string, problem: string | null): void {
    if (problem === (this.problems.get(area) ?? null)) return;
    this.problems.delete(area);
    if (problem) this.problems.set(area, problem);
    this.publish();
  }

  /** Shows how a change to the desktop went when nobody is waiting for the answer, such as one made by a rule. */
  reportDesktop(result: Result<unknown>): void {
    if (result.ok) this.report('desktop', typeof result.value === 'string' ? result.value : null);
    else if (result.error !== SUPERSEDED) this.report('desktop', result.error);
  }

  private get userLook() {
    const { activeLookId, customLooks } = this.settings;
    return activeLookId === null ? null : (findLook(activeLookId, customLooks) ?? null);
  }

  private get ruleLook() {
    return this.effects.lookId === null || this.effects.lookId === this.store.undoneRuleLook ? null : (findLook(this.effects.lookId, this.settings.customLooks) ?? null);
  }

  private get target(): Target {
    if (this.ruleLook) return { look: this.ruleLook, picture: null, fromRule: true };
    const { picture } = this.settings;
    const usable = picture !== null && isUsablePicture(picture, platform);
    this.report('picture', picture !== null && !usable ? 'The picture you chose can no longer be opened, so it is not in use.' : null);
    return { look: this.userLook, picture: usable ? picture : null };
  }

  private publish(): void {
    if (this.publishing) return;
    this.publishing = true;
    setImmediate(() => {
      this.publishing = false;
      if (this.control.quitting) return;
      const { state } = this;
      for (const window of [this.control.window, ...this.widgets.all]) window.webContents.send(CHANNEL.state, state);
      this.parts.stateChanged(state);
    });
  }

  private play(event: SoundEvent): void {
    const request = soundFor(this.settings, this.effects, event);
    if (request) this.control.window.webContents.send(CHANNEL.sound, request);
  }

  private keep(settings: Settings): void {
    this.store.set(settings);
  }

  private useFacts(facts: Facts): void {
    this.countdown.check();
    const next = resolveEffects(this.settings, facts);
    // Check even the first empty result, so a rule that ended while closed can run again.
    if (next.lookId !== this.store.undoneRuleLook) this.store.undoneRuleLook = null;
    if (JSON.stringify(next) === JSON.stringify(this.effects)) return;
    this.effects = next;
    this.settle();
  }

  /** Brings the windows and the desktop in line with the settings and the rules. */
  private settle(): void {
    if (this.control.quitting) return;
    if (this.rulesChecked) {
      this.widgets.sync(this.state);
      this.followSoon();
    }
    this.updateSnapshots();
    this.publish();
  }

  private updateSnapshots(): void {
    this.snapshots.setWanted(this.control.visible || this.widgets.isOpen('system') || this.widgets.isOpen('hud'));
  }

  /** Waits a moment, so moving a slider or a rule that comes and goes does not redraw every time. */
  private followSoon(): void {
    if (this.followTimer) clearTimeout(this.followTimer);
    this.followTimer = setTimeout(() => void this.follow(), FOLLOW_DELAY_MS);
  }

  private async follow(): Promise<void> {
    const result = await this.desktop.follow(this.target, this.settings.apply);
    if (!result) return;
    this.reportDesktop(result);
    if (result.ok) this.play('look-changed');
    this.publish();
  }

  private screensChanged(added: boolean): void {
    this.screenAdded ||= added;
    if (this.screensTimer) clearTimeout(this.screensTimer);
    this.screensTimer = setTimeout(() => {
      const isNew = this.screenAdded;
      this.screenAdded = false;
      this.settle();
      const { target } = this;
      // A new screen starts with the system's own wallpaper, even when nothing else changed.
      if (isNew && (target.look || target.picture)) void this.desktop.show(target, this.settings.apply, true).then((result) => this.reportDesktop(result));
      void this.resumeOriginal();
    }, SCREENS_DELAY_MS);
  }

  /** A display that was away when the original was put back gets its own wallpaper once it is here again. */
  private async resumeOriginal(): Promise<void> {
    const result = await this.desktop.resume();
    if (!result) return;
    this.reportDesktop(result);
    this.publish();
  }

  private matchLoginItem(): void {
    const on = this.parts.login.read();
    if (on !== null && on !== this.settings.launchAtLogin) this.keep({ ...this.settings, launchAtLogin: on });
  }

  private async replaceSettings(next: Settings): Promise<Result> {
    const before = this.settings;
    if (next.launchAtLogin !== before.launchAtLogin) {
      try {
        this.parts.login.write(next.launchAtLogin);
      } catch (error) {
        return fail(messageOf(error));
      }
    }
    const lookGone = next.activeLookId !== null && !findLook(next.activeLookId, next.customLooks);
    this.keep(lookGone ? { ...next, activeLookId: null } : next);
    // Deleting the look in use is not a request to change the desktop.
    if (lookGone && !this.ruleLook) this.desktop.accept(this.target);
    nativeTheme.themeSource = next.theme;
    this.settle();
    await this.watch.recheck();
    return done;
  }

  /** Shows the user's own choice now. A rule in effect goes first, and the choice waits until it ends. */
  private async showChoice(before: Settings, allowed: Settings['apply']): Promise<Result> {
    this.publish();
    if (this.ruleLook) return done;
    const chosen = this.settings;
    const result = await this.desktop.show(this.target, allowed);
    if (result.ok) {
      this.reportDesktop(result);
      this.play('look-changed');
    } else if (result.error !== SUPERSEDED && this.settings.activeLookId === chosen.activeLookId && this.settings.picture === chosen.picture) {
      const { activeLookId, picture } = before;
      this.keep({ ...this.settings, activeLookId, picture });
      // The look of a rule that began meanwhile still has to be shown.
      if (!this.ruleLook) this.desktop.giveUp(this.target);
    }
    this.publish();
    return result.ok ? done : result;
  }

  private async choosePicture(): Promise<Result<boolean>> {
    const { filePaths } = await dialog.showOpenDialog(this.control.window, {
      properties: ['openFile'],
      filters: [{ name: 'Pictures', extensions: pictureTypes(platform) }],
    });
    const file = filePaths[0];
    if (!file) return ok(false);
    return this.applyPicture(file);
  }

  private async applyPicture(file: string): Promise<Result<boolean>> {
    if (!isUsablePicture(file, platform)) return fail('That picture cannot be used. Choose one that is stored on this computer.');
    const size = nativeImage.createFromPath(file).getSize();
    // The OS may support additional formats that Electron cannot measure.
    if ((!size.width || !size.height) && /\.(png|jpe?g)$/i.test(file)) return fail('This picture could not be opened. Choose another picture.');
    const warning = photoWarning(size, largestScreen());
    if (warning) {
      const { response } = await dialog.showMessageBox(this.control.window, {
        type: 'warning',
        message: 'Use this picture as wallpaper?',
        detail: warning,
        buttons: ['Use picture', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
      });
      if (response !== 0) return ok(false);
    }
    const before = this.settings;
    this.keep({ ...before, picture: file });
    const shown = await this.showChoice(before, { ...before.apply, wallpaper: true });
    if (this.ruleLook && this.settings.picture === file) this.desktop.oweWallpaper();
    return shown.ok ? ok(true) : shown;
  }

  private async restoreOriginal(): Promise<Result> {
    const { activeLookId, picture } = this.settings;
    const previousUndo = this.store.undoneRuleLook;
    const rule = this.effects.lookId;
    this.keep({ ...this.settings, activeLookId: null, picture: null });
    this.store.undoneRuleLook = rule;
    const restored = await this.desktop.restore(this.target);
    if (restored.ok) this.report('desktop', restored.value);
    else if (this.settings.activeLookId === null && this.settings.picture === null) {
      // A newer choice or a new rule can arrive while the system is restoring.
      this.keep({ ...this.settings, activeLookId, picture });
      if (this.store.undoneRuleLook === rule) this.store.undoneRuleLook = previousUndo;
      if (this.effects.lookId === rule) this.desktop.giveUp(this.target);
    }
    this.publish();
    return restored.ok ? done : restored;
  }

  private setArranging(on: boolean): Result {
    if (!on) this.widgets.finishMoves();
    this.arranging = on;
    this.settle();
    return done;
  }

  private createCalls(): Calls {
    const { folder, dryRun, system } = this.parts;
    const outside = outsideCalls({
      window: this.control.window,
      dryRun,
      backups: new Backups(folder, app.getVersion(), platform),
      updates: new Updates({
        version: app.getVersion(),
        // An Intel build on Apple silicon should move to the Apple silicon one.
        downloadId: downloadIdFor(process.platform, app.runningUnderARM64Translation ? 'arm64' : process.arch),
        folder: app.getPath('downloads'),
      }),
      settings: () => this.settings,
      state: () => this.state,
      replaceSettings: (settings) => this.replaceSettings(settings),
    });
    return {
      ...outside,
      getState: async () => this.state,
      updateSettings: async (patch) => {
        const merged = mergeSettings(this.settings, patch);
        return merged.ok ? this.replaceSettings(merged.value) : merged;
      },
      applyLook: async (lookId) => {
        const before = this.settings;
        if (!findLook(lookId, before.customLooks)) return fail('That look no longer exists.');
        this.keep({ ...before, activeLookId: lookId });
        return this.showChoice(before, before.apply);
      },
      choosePicture: () => this.choosePicture(),
      applyGalleryPhoto: (id) => {
        const root = app.isPackaged ? process.resourcesPath : path.resolve(app.getAppPath(), '../web/public');
        return this.applyPicture(path.join(root, 'gallery', `${id}.jpg`));
      },
      clearPicture: async () => {
        const before = this.settings;
        if (!before.picture) return done;
        if (!this.userLook && !this.ruleLook) return this.restoreOriginal();
        this.keep({ ...before, picture: null });
        if (this.ruleLook) this.desktop.oweWallpaper();
        return this.showChoice(before, { ...before.apply, wallpaper: true });
      },
      dismissSettingsWarning: async () => {
        if (this.canDismissSettingsWarning) this.store.dismissWarning();
        return done;
      },
      restoreOriginal: () => this.restoreOriginal(),
      setArranging: async (on) => this.setArranging(on),
      resetWidgetPosition: async (id: WidgetId) => {
        const { widgets } = this.settings;
        this.keep({ ...this.settings, widgets: { ...widgets, [id]: { ...widgets[id], x: null, y: null } } });
        this.settle();
        return done;
      },
      startTimer: async (minutes) => {
        this.countdown.start(minutes);
        this.publish();
        return done;
      },
      stopTimer: async () => {
        this.countdown.stop();
        this.publish();
        return done;
      },
      listApps: async () => ok(await system.runningApps()),
      quit: async () => {
        setImmediate(() => app.quit());
      },
    };
  }
}
