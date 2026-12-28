type Pixels = { width: number; height: number };

/** A centred fill enlarges a small image and trims the edges of a different shape. */
export function photoWarning(photo: Pixels, screen: Pixels): string | null {
  const ideal = `For best results, use ${screen.width} × ${screen.height} pixels or a larger picture with the same proportions.`;
  if (!photo.width || !photo.height) return `We could not check this picture’s size. ${ideal}`;
  const soft = photo.width < screen.width || photo.height < screen.height;
  const crop = Math.abs((photo.width * screen.height) / (photo.height * screen.width) - 1) > 0.01;
  if (!soft && !crop) return null;
  const risk = [soft && 'look soft', crop && 'be cropped'].filter(Boolean).join(' and ');
  return `This ${photo.width} × ${photo.height} picture may ${risk}. ${ideal}`;
}

export const WALLPAPER_SIZES = [
  { width: 1920, height: 1440, format: '4:3' },
  { width: 2560, height: 1920, format: '4:3' },
  { width: 2880, height: 2160, format: '4:3' },
  { width: 1920, height: 1080, format: '16:9' },
  { width: 2560, height: 1440, format: '16:9' },
  { width: 3840, height: 2160, format: '16:9 · 4K UHD' },
  { width: 1920, height: 1200, format: '16:10' },
  { width: 2560, height: 1600, format: '16:10' },
  { width: 3024, height: 1964, format: 'MacBook Pro' },
  { width: 3360, height: 1440, format: '21:9' },
  { width: 3440, height: 1440, format: 'Ultrawide' },
  { width: 4096, height: 2160, format: 'DCI 4K' },
].map(({ width, height, format }) => ({
  width, height, id: `${width}x${height}`, label: `${width} × ${height} · ${format}`,
}));
