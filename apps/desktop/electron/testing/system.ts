import type { Appearance, DesktopSystem, Wallpaper } from '../os/types';

/** A desktop that lives in memory. */
export class FakeSystem implements DesktopSystem {
  wallpapersSet: Wallpaper[] = [];
  appearancesSet: Appearance[] = [];
  reads = 0;
  refuses = false;

  constructor(
    public wallpaper: Wallpaper,
    public appearance: Appearance = { mode: 'light', options: {} },
  ) {}

  async getWallpaper() {
    this.reads++;
    if (this.refuses) throw new Error('No answer');
    return this.wallpaper;
  }

  async setWallpaper(wallpaper: Wallpaper) {
    this.wallpapersSet.push(wallpaper);
    this.wallpaper = wallpaper;
  }

  async getAppearance() {
    return this.appearance;
  }

  async setAppearance(appearance: Appearance) {
    this.appearancesSet.push(appearance);
    this.appearance = appearance;
  }

  async runningApps() {
    return [];
  }

  async limits() {
    const ready = { state: 'ready', detail: '' } as const;
    return { wallpaper: ready, appearance: ready };
  }
}

/** The start of a PNG, which is all that is checked of a drawing. */
export function pngOf(width: number, height: number): Uint8Array {
  const bytes = Buffer.alloc(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return new Uint8Array(bytes);
}
