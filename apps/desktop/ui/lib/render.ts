import { drawLook, type RenderRequest } from '@deskmood/core';

/** Draws a look as a PNG at the exact size the main process asked for. Returns null when it cannot. */
export async function renderPng({ look, width, height, tiles }: RenderRequest): Promise<Uint8Array | null> {
  try {
    const canvas = new OffscreenCanvas(width, height);
    const g = canvas.getContext('2d', { alpha: false });
    if (!g) return null;
    if (tiles?.length) {
      for (const tile of tiles) {
        g.save();
        g.beginPath();
        g.rect(tile.x, tile.y, tile.width, tile.height);
        g.clip();
        g.translate(tile.x, tile.y);
        drawLook(g, look, tile.width, tile.height);
        g.restore();
      }
    } else drawLook(g, look, width, height);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return null;
  }
}
