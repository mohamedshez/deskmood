import { WIDGET_IDS, type AppState, type WidgetId } from '@deskmood/core';
import { BrowserWindow, screen } from 'electron';
import { platform } from '../os';
import { lockContents, prepareSession, safePreferences, uiOrigin } from '../security';
import { placeWidgets, type Area } from './placement';

const SAVE_DELAY_MS = 300;
const TAKES_INPUT: readonly WidgetId[] = ['note', 'timer'];

type State = Pick<AppState, 'settings' | 'effects' | 'arranging'>;
type Moved = (id: WidgetId, position: { x: number; y: number }) => void;

/** One small window per widget that is on. */
export class Widgets {
  private readonly windows = new Map<WidgetId, BrowserWindow>();
  private readonly moves = new Map<WidgetId, NodeJS.Timeout>();
  private arranging = false;
  private hidden = false;

  constructor(
    private readonly register: (window: BrowserWindow, id: WidgetId) => void,
    private readonly moved: Moved,
  ) {}

  isOpen(id: WidgetId): boolean {
    return this.windows.has(id);
  }

  get all(): BrowserWindow[] {
    return [...this.windows.values()];
  }

  sync({ settings, effects, arranging }: State): void {
    const areas = screen.getAllDisplays().map((display) => display.workArea);
    const places = placeWidgets(settings.widgets, areas, screen.getPrimaryDisplay().workArea);
    const started = arranging && !this.arranging;
    this.arranging = arranging;
    // Arranging shows widgets a rule is hiding, otherwise there would be nothing to arrange.
    this.hidden = effects.widgetsHidden && !arranging;

    for (const id of WIDGET_IDS) {
      const { enabled, scale, clickThrough, onTop } = settings.widgets[id];
      const existing = this.windows.get(id);
      if (!enabled) {
        existing?.destroy();
        continue;
      }
      if (this.hidden) {
        existing?.hide();
        continue;
      }
      const window = existing ?? this.open(id, places[id], scale);
      // While a widget is being dragged its place on screen is ahead of the saved one.
      if (!this.moves.has(id)) window.setBounds(places[id]);
      if (window.webContents.getZoomFactor() !== scale) window.webContents.setZoomFactor(scale);
      const takesMouse = arranging || !clickThrough;
      window.setIgnoreMouseEvents(!takesMouse);
      if (platform !== 'linux') window.setFocusable(TAKES_INPUT.includes(id) && takesMouse);
      if (platform === 'windows') window.setSkipTaskbar(true);
      window.setAlwaysOnTop(onTop);
      if (existing && !existing.isVisible()) existing.showInactive();
      if (started) window.moveTop();
    }
  }

  private open(id: WidgetId, place: Area, scale: number): BrowserWindow {
    // Chromium shares one zoom level between all pages of a site, so each widget gets a session of its own.
    const partition = `widget-${id}`;
    prepareSession(partition);
    const window = new BrowserWindow({
      ...place,
      title: id,
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      // On Ubuntu a window that cannot take focus is forced above all others, whatever the setting says.
      focusable: platform === 'linux' || TAKES_INPUT.includes(id),
      webPreferences: { ...safePreferences(), partition, zoomFactor: scale },
    });
    this.windows.set(id, window);
    lockContents(window.webContents);
    this.register(window, id);
    if (platform !== 'windows') window.setVisibleOnAllWorkspaces(true, { skipTransformProcessType: true });
    window.on('move', () => this.arranging && this.saveSoon(id));
    window.on('closed', () => {
      clearTimeout(this.moves.get(id));
      this.moves.delete(id);
      if (this.windows.get(id) === window) this.windows.delete(id);
    });
    // A rule or a pause may have hidden the widgets while this one was loading.
    window.once('ready-to-show', () => !this.hidden && window.showInactive());
    void window.loadURL(`${uiOrigin()}/widget/?id=${id}`);
    return window;
  }

  private saveSoon(id: WidgetId): void {
    clearTimeout(this.moves.get(id));
    this.moves.set(id, setTimeout(() => this.save(id), SAVE_DELAY_MS));
  }

  /** Saves drags still waiting. Called before arranging ends, so nothing snaps back. */
  finishMoves(): void {
    for (const [id, timer] of this.moves) {
      clearTimeout(timer);
      this.save(id);
    }
  }

  private save(id: WidgetId): void {
    const window = this.windows.get(id);
    this.moves.delete(id);
    if (!window) return;
    const { x, y } = window.getBounds();
    this.moved(id, { x, y });
  }
}
