import type { DownloadId } from '@deskmood/core';

export type VisitorSystem = 'mac' | 'windows' | 'linux' | 'phone' | 'unknown';
export type Visitor = { system: VisitorSystem; intel: boolean };

export function systemFrom(userAgent: string, touchPoints: number): VisitorSystem {
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(userAgent)) return 'phone';
  // An iPad asking for the desktop site calls itself a Mac. No Mac has a touch screen.
  if (/Macintosh/.test(userAgent)) return touchPoints > 1 ? 'phone' : 'mac';
  if (/Windows NT/.test(userAgent)) return 'windows';
  if (/Linux/.test(userAgent)) return 'linux';
  return 'unknown';
}

export function installerFor({ system, intel }: Visitor): DownloadId | null {
  switch (system) {
    case 'mac':
      return intel ? 'mac-x64' : 'mac-arm64';
    case 'windows':
      return 'windows-x64';
    case 'linux':
      return 'linux-x64';
    default:
      return null;
  }
}
