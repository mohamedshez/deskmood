import { BRAND } from '@deskmood/core';
import { X11_SWITCH } from './x11';

export const HIDDEN = '--hidden';

/** Quoting as the desktop entry format asks for: a quoted string, then the escapes of a text value on top. */
export function autostartEntry(program: string): string {
  const quoted = program.replace(/[\\"`$]/g, '\\$&').replaceAll('\\', '\\\\').replaceAll('%', '%%');
  return [
    '[Desktop Entry]',
    'Type=Application',
    `Name=${BRAND.name}`,
    `Comment=${BRAND.tagline}`,
    `Exec="${quoted}" ${X11_SWITCH} ${HIDDEN}`,
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}

/** Startup tools turn an entry off by writing one of these two lines into it, and leave the file in place. */
export const autostartIsOn = (entry: string): boolean => !/^(?:X-GNOME-Autostart-enabled\s*=\s*false|Hidden\s*=\s*true)\s*$/m.test(entry);
