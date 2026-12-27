import { BRAND } from '@livery/core';

export const HIDDEN = '--hidden';

/** Quoting as the desktop entry format asks for: a quoted string, then the escapes of a text value on top. */
export function autostartEntry(program: string): string {
  const quoted = program.replace(/[\\"`$]/g, '\\$&').replaceAll('\\', '\\\\').replaceAll('%', '%%');
  return [
    '[Desktop Entry]',
    'Type=Application',
    `Name=${BRAND.name}`,
    `Comment=${BRAND.tagline}`,
    `Exec="${quoted}" ${HIDDEN}`,
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}
