import { flushSync } from 'react-dom';

/** Runs a change with the stage painted over from the left, as when a look is chosen. At once under reduced motion. */
export function repaint(change: () => void): void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || !document.startViewTransition) {
    change();
    return;
  }
  // A second change before the first has finished cuts it short, which is not an error.
  document.startViewTransition(() => flushSync(change)).ready.catch(() => {});
}
