import { expect, it } from 'vitest';
import { menuCommand, startedOnX11 } from '../../../tools/installer-platforms.mjs';

it('reads the command that the applications menu runs', () => {
  const entry = '[Desktop Entry]\nName=Deskmood\nExec=/opt/Deskmood/deskmood --ozone-platform=x11 %U\nType=Application\n\n[Desktop Action new]\nExec=/bin/other\n';
  expect(menuCommand(entry)).toEqual(['/opt/Deskmood/deskmood', '--ozone-platform=x11']);
  expect(menuCommand('[Desktop Entry]\nExec=/opt/Deskmood/deskmood %U\n')).toEqual(['/opt/Deskmood/deskmood']);
  expect(() => menuCommand('[Desktop Entry]\nName=Deskmood\n')).toThrow(/Exec/);
});

it('tells from its own command line whether a process was started on X11', () => {
  expect(startedOnX11('/opt/Deskmood/deskmood\0--ozone-platform=x11\0--hidden\0')).toBe(true);
  expect(startedOnX11('/opt/Deskmood/deskmood\0--hidden\0')).toBe(false);
  expect(startedOnX11('/opt/Deskmood/deskmood\0--ozone-platform=wayland\0')).toBe(false);
});
