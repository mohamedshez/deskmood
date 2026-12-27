/** The one place the product name, address and repository are set. */
export const BRAND = {
  name: 'Livery',
  slug: 'livery',
  appId: 'app.shez.livery',
  site: 'https://livery.shez.app',
  repo: 'mohamedshez/livery',
  repoUrl: 'https://github.com/mohamedshez/livery',
  tagline: 'One look for your whole desktop.',
} as const;

export type DownloadId = 'mac-arm64' | 'mac-x64' | 'windows-x64' | 'linux-x64';

/** Installer names carry no version, so "latest" links never go stale. */
export const DOWNLOADS: Record<DownloadId, { file: string; label: string; needs: string }> = {
  'mac-arm64': { file: 'Livery-mac-apple-silicon.dmg', label: 'Mac with Apple silicon', needs: 'macOS 13 or later' },
  'mac-x64': { file: 'Livery-mac-intel.dmg', label: 'Mac with Intel', needs: 'macOS 13 or later' },
  'windows-x64': { file: 'Livery-windows-setup.exe', label: 'Windows', needs: 'Windows 10 or 11, 64-bit' },
  'linux-x64': { file: 'Livery-ubuntu-amd64.deb', label: 'Ubuntu', needs: 'Latest Ubuntu LTS, 64-bit' },
};

/** One line per file: 64 hex characters, two spaces, file name. */
export const CHECKSUMS_FILE = 'SHA256SUMS.txt';

export const latestDownload = (file: string): string => `${BRAND.repoUrl}/releases/latest/download/${file}`;
