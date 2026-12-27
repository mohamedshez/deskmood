import { readFileSync } from 'node:fs';
import { platform } from './index';

const FIRST_WINDOWS_11_BUILD = 22_000;

export function osName(version: string): string {
  if (platform === 'macos') return `macOS ${version}`;
  if (platform === 'windows') return `Windows ${Number(version.split('.')[2]) >= FIRST_WINDOWS_11_BUILD ? 11 : 10} (${version})`;
  try {
    return /^PRETTY_NAME="?([^"\n]+)"?$/m.exec(readFileSync('/etc/os-release', 'utf8'))?.[1] ?? 'Linux';
  } catch {
    return 'Linux';
  }
}
