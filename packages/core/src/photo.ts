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
