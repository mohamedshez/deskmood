/** The one place the product name, address and repository are set. */
export const BRAND = {
  name: 'Deskmood',
  slug: 'deskmood',
  appId: 'app.shez.deskmood',
  site: 'https://deskmood.shez.app',
  repo: 'mohamedshez/deskmood',
  repoUrl: 'https://github.com/mohamedshez/deskmood',
  tagline: 'One look for your whole desktop.',
} as const;

export type DownloadId = 'mac-arm64' | 'mac-x64' | 'windows-x64' | 'linux-x64';

/** Installer names carry no version, so "latest" links never go stale. */
export const DOWNLOADS: Record<DownloadId, { file: string; label: string; needs: string }> = {
  'mac-arm64': { file: 'Deskmood-mac-apple-silicon.dmg', label: 'Mac with Apple silicon', needs: 'macOS 13 or later' },
  'mac-x64': { file: 'Deskmood-mac-intel.dmg', label: 'Mac with Intel', needs: 'macOS 13 or later' },
  'windows-x64': { file: 'Deskmood-windows-setup.exe', label: 'Windows', needs: 'Windows 10 or 11, 64-bit' },
  'linux-x64': { file: 'Deskmood-ubuntu-amd64.deb', label: 'Ubuntu', needs: 'Latest Ubuntu LTS, 64-bit' },
};

/** One line per file: 64 hex characters, two spaces, file name. */
export const CHECKSUMS_FILE = 'SHA256SUMS.txt';

export const latestDownload = (file: string): string => `${BRAND.repoUrl}/releases/latest/download/${file}`;
