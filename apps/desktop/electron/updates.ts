import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants, createReadStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { copyFile, open, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS, type DownloadId, type Result, type UpdateInfo } from '@deskmood/core';
import { z } from 'zod';
import { fail, ok } from './result';

const LATEST = `https://api.github.com/repos/${BRAND.repo}/releases/latest`;
const API_TIMEOUT_MS = 15_000;
const DOWNLOAD_TIMEOUT_MS = 15 * 60_000;
const MARK_ERROR = 'The installer could not be marked as a download, so it was deleted. Try the release page instead.';
const MARK_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;

const releaseSchema = z.object({
  tag_name: z.string(),
  html_url: z.string(),
  assets: z.array(z.object({ name: z.string(), size: z.number(), browser_download_url: z.string() })),
});
type Release = z.infer<typeof releaseSchema>;

/** Numbers of a version such as "v1.10.2", or null. Anything after a dash is ignored. */
export function versionParts(version: string): number[] | null {
  const match = /^v?(\d+(?:\.\d+)*)(?:[-+].*)?$/.exec(version.trim());
  return match?.[1] ? match[1].split('.').map(Number) : null;
}

export function isNewer(latest: string, current: string): boolean {
  const a = versionParts(latest);
  const b = versionParts(current);
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

/** The SHA-256 listed for a file, in lower case, or null. */
export function findChecksum(list: string, file: string): string | null {
  for (const line of list.split(/\r?\n/)) {
    const match = /^([0-9a-f]{64}) [ *](.+)$/i.exec(line);
    if (match?.[1] && match[2] === file) return match[1].toLowerCase();
  }
  return null;
}

/** Release files live on github.com, which sends the browser on to githubusercontent.com. */
export function isDownloadAddress(address: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(address);
    return protocol === 'https:' && port === '' && (hostname === 'github.com' || hostname.endsWith('.githubusercontent.com'));
  } catch {
    return false;
  }
}

export function downloadIdFor(system: NodeJS.Platform, arch: string): DownloadId | null {
  const id = `${system === 'darwin' ? 'mac' : system === 'win32' ? 'windows' : system}-${arch}`;
  return Object.hasOwn(DOWNLOADS, id) ? (id as DownloadId) : null;
}

/** Marks a file as coming from the internet, as a browser does, so Gatekeeper or SmartScreen checks it when it is opened. */
export async function markAsDownload(file: string, system: NodeJS.Platform = process.platform, now = new Date()): Promise<void> {
  if (system === 'win32') return writeFile(`${file}:Zone.Identifier`, '[ZoneTransfer]\r\nZoneId=3\r\n');
  if (system !== 'darwin') return;
  const seconds = Math.floor(now.getTime() / 1000).toString(16);
  await promisify(execFile)('/usr/bin/xattr', ['-w', 'com.apple.quarantine', `0083;${seconds};${BRAND.name};`, file], { timeout: MARK_TIMEOUT_MS });
}

type ChooseFolder = () => Promise<string | null>;

type Options = {
  version: string;
  downloadId: DownloadId | null;
  folder: string;
  fetch?: typeof fetch;
  mark?: ((file: string) => Promise<void>) | undefined;
};

export class Updates {
  private readonly fetch: typeof fetch;
  private running: Promise<Result<string>> | null = null;

  constructor(private readonly options: Options) {
    this.fetch = options.fetch ?? fetch;
  }

  async check(): Promise<Result<UpdateInfo>> {
    const release = await this.latest();
    return release.ok ? ok(this.describe(release.value)) : release;
  }

  /** Downloads the installer, and keeps it only when its SHA-256 is the published one. Asking again meanwhile joins the running download. */
  download(chooseFolder?: ChooseFolder): Promise<Result<string>> {
    this.running ??= this.downloadLatest(chooseFolder).finally(() => (this.running = null));
    return this.running;
  }

  private async downloadLatest(chooseFolder?: ChooseFolder): Promise<Result<string>> {
    const release = await this.latest();
    if (!release.ok) return release;
    const { newer, latest } = this.describe(release.value);
    if (!newer) return fail('You already have the latest version.');
    const file = this.installerName;
    const installer = release.value.assets.find((asset) => asset.name === file);
    const list = release.value.assets.find((asset) => asset.name === CHECKSUMS_FILE);
    if (!file || !installer) return fail('This release has no installer for this computer.');
    if (!list) return fail('This release has no checksums, so the installer cannot be verified. Nothing was downloaded.');

    try {
      const expected = findChecksum(await (await this.get(list.browser_download_url)).text(), file);
      if (!expected) return fail('The checksum for this installer is missing, so it cannot be verified. Nothing was downloaded.');
      return await this.save(installer.browser_download_url, file, latest, expected, chooseFolder);
    } catch (error) {
      return fail(error instanceof AddressError ? error.message : 'The download did not finish. Check your internet connection and try again.');
    }
  }

  private get installerName(): string | null {
    return this.options.downloadId && DOWNLOADS[this.options.downloadId].file;
  }

  private describe(release: Release): UpdateInfo {
    const asset = release.assets.find(({ name }) => name === this.installerName);
    return {
      current: this.options.version,
      latest: release.tag_name.replace(/^v/, ''),
      newer: isNewer(release.tag_name, this.options.version),
      pageUrl: release.html_url,
      asset: asset ? { name: asset.name, bytes: asset.size } : null,
    };
  }

  private async latest(): Promise<Result<Release>> {
    let response: Response;
    try {
      response = await this.fetch(LATEST, {
        headers: { accept: 'application/vnd.github+json', 'user-agent': BRAND.slug },
        redirect: 'error',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
      });
    } catch {
      return fail('GitHub could not be reached. Check your internet connection and try again.');
    }
    if (response.status === 404) return fail('No version has been published yet.');
    if (response.status === 403 || response.status === 429) return fail('GitHub is limiting requests from your network. Try again in an hour.');
    if (!response.ok) return fail(`GitHub answered with an error (${response.status}). Try again later.`);
    const release = releaseSchema.safeParse(await response.json().catch(() => null));
    return release.success ? ok(release.data) : fail('GitHub sent an answer that was not understood. Try again later.');
  }

  /** Follows redirects by hand, so every address on the way is checked. */
  private async get(address: string): Promise<Response> {
    let next = address;
    for (let step = 0; step <= MAX_REDIRECTS; step++) {
      if (!isDownloadAddress(next)) throw new AddressError('The download pointed to an address outside GitHub, so it was stopped.');
      const response = await this.fetch(next, {
        headers: { 'user-agent': BRAND.slug },
        redirect: 'manual',
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
      const location = response.headers.get('location');
      if (response.status < 300 || response.status > 399 || !location) {
        if (!response.ok) throw new Error(`Status ${response.status}`);
        return response;
      }
      next = new URL(location, next).href;
    }
    throw new Error('Too many redirects');
  }

  private async save(address: string, file: string, version: string, expected: string, chooseFolder?: ChooseFolder): Promise<Result<string>> {
    const { folder } = this.options;
    // A name of its own, so another copy of the app can never write into it.
    const partial = path.join(folder, `${file}.${randomUUID()}.part`);
    try {
      const response = await this.get(address);
      if (!response.body) throw new Error('Empty answer');
      const reader = response.body.getReader();
      mkdirSync(folder, { recursive: true });
      removeLeftovers(folder, file);
      const hash = createHash('sha256');
      const output = await open(partial, 'wx');
      try {
        for (let part = await reader.read(); !part.done; part = await reader.read()) {
          hash.update(part.value);
          await output.appendFile(part.value);
        }
      } finally {
        // Windows can neither rename nor delete a file that is still open.
        await output.close();
        await reader.cancel().catch(() => undefined);
      }
      if (hash.digest('hex') !== expected) return fail('The downloaded file did not match its published checksum, so it was deleted.');
      const saved = await this.finish(partial, file, version);
      if (saved || !chooseFolder) return saved ?? fail(MARK_ERROR);
      const other = await chooseFolder();
      if (!other) return fail('Download cancelled. No installer was saved.');
      if (path.resolve(other) === path.resolve(folder)) return fail(MARK_ERROR);
      return await this.saveElsewhere(partial, other, file, version, expected);
    } finally {
      rmSync(partial, { force: true });
    }
  }

  /** Only a failed security mark can trigger a folder change. Never give an unmarked file its installer name. */
  private async finish(partial: string, file: string, version: string): Promise<Result<string> | null> {
    const { mark = markAsDownload } = this.options;
    try {
      await mark(partial);
    } catch {
      return null;
    }
    const target = freeName(path.dirname(partial), file, version);
    renameSync(partial, target);
    return ok(target);
  }

  private async saveElsewhere(source: string, folder: string, file: string, version: string, expected: string): Promise<Result<string>> {
    const copy = path.join(folder, `${file}.${randomUUID()}.part`);
    try {
      await copyFile(source, copy, constants.COPYFILE_EXCL);
      try {
        // The source could have changed while the folder picker was open.
        const hash = createHash('sha256');
        for await (const chunk of createReadStream(copy)) hash.update(chunk);
        if (hash.digest('hex') !== expected) return fail('The copy failed its checksum check and was deleted.');
        return (await this.finish(copy, file, version)) ?? fail(MARK_ERROR);
      } finally {
        rmSync(copy, { force: true });
      }
    } catch {
      return fail('The installer could not be saved in that folder. Try another location.');
    }
  }
}

class AddressError extends Error {}

const PARTIAL_END = /^\.[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.part$/;

/** Deletes unfinished downloads of this installer that the app was closed on. One that another copy may still be writing is younger. */
function removeLeftovers(folder: string, file: string): void {
  try {
    for (const name of readdirSync(folder)) {
      if (!name.startsWith(file) || !PARTIAL_END.test(name.slice(file.length))) continue;
      const leftover = path.join(folder, name);
      if (Date.now() - statSync(leftover).mtimeMs > DOWNLOAD_TIMEOUT_MS) rmSync(leftover, { force: true });
    }
  } catch {
    // Tidying up must never stop a download.
  }
}

/** "Name-1.2.0.dmg", or "Name-1.2.0-2.dmg" when that is taken, so nothing in Downloads is replaced. */
function freeName(folder: string, file: string, version: string): string {
  const { name, ext } = path.parse(file);
  const label = versionParts(version)?.join('.') ?? 'latest';
  for (let copy = 1; ; copy++) {
    const target = path.join(folder, `${name}-${label}${copy === 1 ? '' : `-${copy}`}${ext}`);
    if (!existsSync(target)) return target;
  }
}
