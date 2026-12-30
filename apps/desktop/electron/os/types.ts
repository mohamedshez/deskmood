import { z } from 'zod';

// Stored alongside the file so filtering or reordering displays keeps each fit with its picture.
const channel = z.number().min(0).max(1);
export const macFitSchema = z.object({
  scaling: z.number().int().min(0).max(3).optional(),
  clipping: z.boolean().optional(),
  fill: z.tuple([channel, channel, channel, channel]).optional(),
});

/** What fills one screen. On Ubuntu the first entry is the light picture and the second the dark one. */
export type Picture = { kind: 'file'; file: string; macFit?: z.infer<typeof macFitSchema> | undefined } | { kind: 'colour' } | { kind: 'unknown' };

export const dimensions = z.object({ width: z.number().int().positive(), height: z.number().int().positive() });

export type Wallpaper = {
  /** Live pixel sizes by native display ID. Never persisted with the original pictures. */
  sizes?: Map<string, z.infer<typeof dimensions>>;
  pictures: Picture[];
  /**
   * Which display each picture belongs to, in the same order, on systems with a picture per display.
   * When it is given to setWallpaper, only these displays are changed, and those not connected are passed over.
   */
  screens?: string[] | undefined;
  /** Settings of this system that travel with the picture, such as how it is fitted. */
  options: Record<string, string>;
  /** False when the system shows something an app cannot put back, such as a moving wallpaper. */
  exact: boolean;
};

export type Appearance = { mode: 'light' | 'dark'; options: Record<string, string> };

export type Support = { state: 'ready' | 'limited' | 'unavailable'; detail: string };

/** Everything that differs between systems. One file per system implements it. */
export interface DesktopSystem {
  getWallpaper(): Promise<Wallpaper>;
  /** With fewer pictures than displays and no display named, the first one fills the rest. Missing options mean "fill the screen". */
  setWallpaper(wallpaper: Wallpaper): Promise<void>;
  getAppearance(): Promise<Appearance>;
  setAppearance(appearance: Appearance): Promise<void>;
  runningApps(): Promise<string[]>;
  limits(): Promise<{ wallpaper: Support; appearance: Support }>;
}

export const picture = (file: string): Wallpaper => ({ pictures: [{ kind: 'file', file }], options: {}, exact: true });

export const uniqueSorted = (names: readonly string[]): string[] =>
  [...new Set(names.map((name) => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
