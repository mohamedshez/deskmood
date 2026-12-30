import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from '../files';

export type Drawing = { file: string; bySize?: Map<string, string>; spanned?: boolean };

export function filesOf(drawing: Drawing): string[] {
  return drawing.bySize ? [...drawing.bySize.values()] : [drawing.file];
}

/** macOS keeps the old file on desktop spaces that were not visible, so the last few drawings stay. */
const KEEP = 5;

/** Drawn wallpapers. Each gets a new name, because Windows and macOS may keep showing an old picture under a reused one. */
export class Drawings {
  constructor(readonly folder: string) {}

  save(png: Uint8Array): string {
    const file = path.join(this.folder, `look-${randomUUID()}.png`);
    writeAtomic(file, png);
    return file;
  }

  remove(file: string): void {
    rmSync(file, { force: true });
  }

  /** Deletes older drawings that are not on any screen. */
  prune(inUse: readonly string[]): void {
    if (!existsSync(this.folder)) return;
    const newestFirst = readdirSync(this.folder)
      .filter((name) => name.startsWith('look-'))
      .map((name) => path.join(this.folder, name))
      .map((file) => ({ file, at: statSync(file).mtimeMs }))
      .sort((a, b) => b.at - a.at);
    for (const { file } of newestFirst.slice(KEEP)) if (!inUse.includes(file)) this.remove(file);
  }
}

/** Width and height from a PNG header, or null when the bytes are not a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((byte, index) => bytes[index] !== byte)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
