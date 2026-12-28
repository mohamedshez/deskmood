import { BRAND, drawLook, type Look } from '@deskmood/core';

export type Size = { width: number; height: number };

/** Draws the look with the same code as the app and saves it as a PNG. */
export async function saveWallpaper(look: Look, { width, height }: Size, photo?: HTMLImageElement | null): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw pictures.');
  if (photo) {
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const w = photo.naturalWidth * scale;
    const h = photo.naturalHeight * scale;
    context.imageSmoothingQuality = 'high';
    context.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
  } else drawLook(context, look, width, height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('This browser could not make a picture that large.');

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${BRAND.slug}-${photo ? 'picture' : look.id}-${width}x${height}.png`;
  link.click();
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
