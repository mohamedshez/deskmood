import { statSync } from 'node:fs';
import path from 'node:path';
import type { Platform } from '@deskmood/core';

const COMMON = ['png', 'jpg', 'jpeg'];
export const pictureTypes = (platform: Platform): string[] =>
  ({ macos: [...COMMON, 'heic', 'tif', 'tiff'], windows: [...COMMON, 'bmp'], linux: [...COMMON, 'webp'] })[platform];

/**
 * A picture path can arrive in a backup made by someone else. Network paths are refused before the disk is
 * touched, because on Windows merely looking at one signs in to that server.
 */
export function isUsablePicture(file: string, platform: Platform): boolean {
  if (/^[\\/]{2}/.test(file) || !path.isAbsolute(file)) return false;
  if (!pictureTypes(platform).includes(path.extname(file).slice(1).toLowerCase())) return false;
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
}
