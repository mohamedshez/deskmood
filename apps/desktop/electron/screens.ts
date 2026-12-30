import { screen } from 'electron';
import { layout, physicalSize } from './look/layout';
import type { Size } from './look/renderer';

export const screenLayout = () => layout(screen.getAllDisplays(), process.platform === 'linux');

/** Used for photo warnings and systems that expose a single wallpaper. */
export function largestScreen(): Size {
  const [largest] = screen
    .getAllDisplays()
    .map(physicalSize)
    .sort((a, b) => b.width * b.height - a.width * a.height);
  return largest ?? { width: 1920, height: 1080 };
}
