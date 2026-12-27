import type { Wallpaper } from '../os/types';
import { FakeSystem } from '../testing/system';

/** A Mac with several displays. Each keeps its own picture, also while it is not connected. */
export class FakeScreens extends FakeSystem {
  readonly shows = new Map<string, string>();
  connected: string[];

  constructor(screens: Record<string, string>) {
    super({ pictures: [], options: {}, exact: true });
    for (const [screen, file] of Object.entries(screens)) this.shows.set(screen, file);
    this.connected = Object.keys(screens);
  }

  override async getWallpaper(): Promise<Wallpaper> {
    this.reads++;
    if (this.refuses) throw new Error('No answer');
    const pictures = this.connected.map((screen) => ({ kind: 'file', file: this.shows.get(screen) ?? '' }) as const);
    return { pictures, screens: [...this.connected], options: {}, exact: true };
  }

  override async setWallpaper(wallpaper: Wallpaper) {
    this.wallpapersSet.push(wallpaper);
    this.connected.forEach((screen, index) => {
      const at = wallpaper.screens ? wallpaper.screens.indexOf(screen) : index < wallpaper.pictures.length ? index : 0;
      const picture = wallpaper.pictures[at];
      if (picture?.kind === 'file') this.shows.set(screen, picture.file);
    });
  }
}
