import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS } from '@livery/core';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './testing/folder';
import { Updates, downloadIdFor, findChecksum, isDownloadAddress, isNewer, versionParts } from './updates';

describe('versions', () => {
  it('reads the numbers of a version', () => {
    expect(versionParts('v1.10.2')).toEqual([1, 10, 2]);
    expect(versionParts('2.0.0-beta.1')).toEqual([2, 0, 0]);
    expect(versionParts('latest')).toBeNull();
    expect(versionParts('1.2.x')).toBeNull();
  });

  it.each([
    ['v1.10.0', '1.9.9', true],
    ['1.0.1', '1.0.0', true],
    ['2.0', '1.9.9', true],
    ['1.0.0', '1.0.0', false],
    ['1.0', '1.0.0', false],
    ['1.0.0', '1.0.1', false],
    ['nonsense', '1.0.0', false],
  ])('%s is newer than %s: %s', (latest, current, expected) => expect(isNewer(latest, current)).toBe(expected));
});

const HASH = 'A'.repeat(64);

it('finds the checksum of exactly the file asked for', () => {
  const list = `${'b'.repeat(64)}  other-app.dmg\r\n${HASH}  app.dmg\n${'c'.repeat(64)} *app.exe\n`;
  expect(findChecksum(list, 'app.dmg')).toBe(HASH.toLowerCase());
  expect(findChecksum(list, 'app.exe')).toBe('c'.repeat(64));
  expect(findChecksum(list, 'dmg')).toBeNull();
  expect(findChecksum('abc  app.dmg', 'app.dmg')).toBeNull();
});

it.each([
  ['https://github.com/a/b/releases/download/v1/app.dmg', true],
  ['https://release-assets.githubusercontent.com/x', true],
  ['http://github.com/a', false],
  ['https://github.com.example.com/a', false],
  ['https://evilgithubusercontent.com/a', false],
  ['https://github.com@example.com/a', false],
  ['https://github.com:8443/a', false],
  ['not an address', false],
])('download address %s: %s', (address, expected) => expect(isDownloadAddress(address)).toBe(expected));

it('names the installer for this computer', () => {
  expect(downloadIdFor('darwin', 'arm64')).toBe('mac-arm64');
  expect(downloadIdFor('win32', 'x64')).toBe('windows-x64');
  expect(downloadIdFor('linux', 'x64')).toBe('linux-x64');
  expect(downloadIdFor('linux', 'riscv64')).toBeNull();
});

const FILE = DOWNLOADS['mac-arm64'].file;
const BODY = 'the installer';
const SUM = createHash('sha256').update(BODY).digest('hex');
const at = (name: string) => `https://github.com/${BRAND.repo}/releases/download/v2.0.0/${name}`;
const STORED = 'https://release-assets.githubusercontent.com/stored';
const release = (names: string[], tag = 'v2.0.0') =>
  Response.json({ tag_name: tag, html_url: 'https://github.com/x', assets: names.map((name) => ({ name, size: 13, browser_download_url: at(name) })) });
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

function setUp(answers: Partial<Record<'latest' | 'sums' | 'file' | 'stored', () => Response>> = {}) {
  const folder = path.join(tempFolder(), 'Downloads');
  const asked: string[] = [];
  const all = {
    latest: () => release([FILE, CHECKSUMS_FILE]),
    sums: () => new Response(`${SUM}  ${FILE}\n`),
    file: () => redirect(STORED),
    stored: () => new Response(BODY),
    ...answers,
  };
  const fake: typeof fetch = async (input) => {
    const address = String(input);
    asked.push(address);
    if (address.startsWith('https://api.github.com/')) return all.latest();
    if (address === at(CHECKSUMS_FILE)) return all.sums();
    return address === at(FILE) ? all.file() : all.stored();
  };
  return { folder, asked, updates: new Updates({ version: '1.0.0', downloadId: 'mac-arm64', folder, fetch: fake }) };
}

describe('Updates', () => {
  it('describes the latest release', async () => {
    expect(await setUp().updates.check()).toEqual({
      ok: true,
      value: { current: '1.0.0', latest: '2.0.0', newer: true, pageUrl: 'https://github.com/x', asset: { name: FILE, bytes: 13 } },
    });
  });

  it.each([
    [404, /No version has been published/],
    [403, /limiting requests/],
    [500, /\(500\)/],
  ])('explains status %i', async (status, message) => {
    const result = await setUp({ latest: () => new Response('', { status }) }).updates.check();
    expect(!result.ok && result.error).toMatch(message);
  });

  it('explains being offline and an answer it cannot read', async () => {
    const offline = await setUp({ latest: () => { throw new TypeError('offline'); } }).updates.check();
    expect(!offline.ok && offline.error).toMatch(/could not be reached/);
    const odd = await setUp({ latest: () => new Response('<html>') }).updates.check();
    expect(!odd.ok && odd.error).toMatch(/not understood/);
  });

  it('keeps an installer with the right checksum, and never replaces an earlier one', async () => {
    const { updates, folder } = setUp();
    const { name, ext } = path.parse(FILE);
    const first = path.join(folder, `${name}-2.0.0${ext}`);
    expect(await updates.download()).toEqual({ ok: true, value: first });
    expect(readFileSync(first, 'utf8')).toBe(BODY);
    expect(await updates.download()).toEqual({ ok: true, value: path.join(folder, `${name}-2.0.0-2${ext}`) });
  });

  it('deletes an installer whose checksum differs', async () => {
    const { updates, folder } = setUp({ stored: () => new Response('something else') });
    const result = await updates.download();
    expect(!result.ok && result.error).toMatch(/did not match/);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('deletes half a download', async () => {
    const broken = () => {
      let sent = false;
      return new Response(new ReadableStream({
        pull(controller) {
          if (sent) return controller.error(new Error('cut off'));
          sent = true;
          controller.enqueue(new TextEncoder().encode('the'));
        },
      }));
    };
    const { updates, folder } = setUp({ stored: broken });
    const result = await updates.download();
    expect(!result.ok && result.error).toMatch(/did not finish/);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('does not follow a redirect away from GitHub', async () => {
    const { updates, folder, asked } = setUp({ file: () => redirect('https://example.com/app.dmg') });
    const result = await updates.download();
    expect(!result.ok && result.error).toMatch(/outside GitHub/);
    expect(asked).not.toContain('https://example.com/app.dmg');
    expect(existsSync(folder)).toBe(false);
  });

  it.each([
    ['no newer version', { latest: () => release([FILE, CHECKSUMS_FILE], 'v1.0.0') }, /already have/],
    ['no installer', { latest: () => release([CHECKSUMS_FILE]) }, /no installer/],
    ['no checksum file', { latest: () => release([FILE]) }, /no checksums/],
    ['installer not in the list', { sums: () => new Response(`${SUM}  other`) }, /checksum for this installer is missing/],
  ])('downloads nothing with %s', async (_, answers, message) => {
    const { updates, asked } = setUp(answers);
    const result = await updates.download();
    expect(!result.ok && result.error).toMatch(message);
    expect(asked).not.toContain(at(FILE));
  });
});
