import { expect, it } from 'vitest';
import { menuCommand, startedOnX11 } from '../../../tools/installer-platforms.mjs';

it('reads the command that the applications menu runs', () => {
  const entry = '[Desktop Entry]\nName=Livery\nExec=/opt/Livery/livery --ozone-platform=x11 %U\nType=Application\n\n[Desktop Action new]\nExec=/bin/other\n';
  expect(menuCommand(entry)).toEqual(['/opt/Livery/livery', '--ozone-platform=x11']);
  expect(menuCommand('[Desktop Entry]\nExec=/opt/Livery/livery %U\n')).toEqual(['/opt/Livery/livery']);
  expect(() => menuCommand('[Desktop Entry]\nName=Livery\n')).toThrow(/Exec/);
});

it('tells from its own command line whether a process was started on X11', () => {
  expect(startedOnX11('/opt/Livery/livery\0--ozone-platform=x11\0--hidden\0')).toBe(true);
  expect(startedOnX11('/opt/Livery/livery\0--hidden\0')).toBe(false);
  expect(startedOnX11('/opt/Livery/livery\0--ozone-platform=wayland\0')).toBe(false);
});
