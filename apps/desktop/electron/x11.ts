import { spawnSync } from 'node:child_process';

/** Widgets place themselves, which Wayland does not allow, so on Linux the app runs on X11. */
export const X11_SWITCH = '--ozone-platform=x11';

/**
 * Chromium picks the display system before any of our code runs, so the switch has to be there from the start.
 * The menu and login entries carry it. For any other start this runs the app again with it, waits, and returns
 * the exit code. Null means carry on in this process, which is always so for the second one.
 */
export function runOnX11(argv: readonly string[], program = process.execPath): number | null {
  const args = argv.slice(1);
  const isDisplayChoice = (arg: string) => /^--?ozone-platform=/.test(arg);
  const chosen = args.filter(isDisplayChoice);
  if (chosen.length === 1 && chosen[0] === X11_SWITCH) return null;
  const { error, status } = spawnSync(program, [X11_SWITCH, ...args.filter((arg) => !isDisplayChoice(arg))], { stdio: 'inherit' });
  if (error) return null;
  return status ?? 1;
}
