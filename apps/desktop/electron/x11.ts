import { spawnSync } from 'node:child_process';

/** Widgets place themselves, which Wayland does not allow, so on Linux the app runs on X11. */
export const X11_SWITCH = '--ozone-platform=x11';

/**
 * Chromium picks the display system before any of our code runs, so the switch has to be there from the start.
 * The menu and login entries carry it. For any other start replace the current process with the same executable.
 * Only runtimes without execve need a waiting parent. Null means continue startup here.
 */
export function runOnX11(argv: readonly string[], program = process.execPath, replace: typeof process.execve | null = process.execve): number | null {
  const args = argv.slice(1);
  const isDisplayChoice = (arg: string) => /^--?ozone-platform=/.test(arg);
  const chosen = args.filter(isDisplayChoice);
  if (chosen.length === 1 && chosen[0] === X11_SWITCH) return null;
  const next = [X11_SWITCH, ...args.filter((arg) => !isDisplayChoice(arg))];
  if (replace) replace(program, [program, ...next], process.env);
  const { error, status } = spawnSync(program, next, { stdio: 'inherit' });
  if (error) return null;
  return status ?? 1;
}
