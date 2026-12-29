import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS } from '@deskmood/core';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './testing/folder';
import { Updates, downloadIdFor, markAsDownload, findChecksum, isDownloadAddress, isNewer, versionParts } from './updates';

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
  expect(downloadIdFor('darwin', 'x64')).toBeNull();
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

function setUp(answers: Partial<Record<'latest' | 'sums' | 'file' | 'stored', () => Response>> = {}, mark?: (file: string) => Promise<void>) {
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
  const again = () => new Updates({ version: '1.0.0', downloadId: 'mac-arm64', folder, fetch: fake, mark });
  return { folder, asked, again, updates: again() };
}

describe('the mark of a downloaded file', () => {
  const file = () => {
    const made = path.join(tempFolder(), 'installer');
    writeFileSync(made, BODY);
    return made;
  };

  it.runIf(process.platform === 'darwin')('is the quarantine attribute on a Mac', async () => {
    const installer = file();
    await markAsDownload(installer, 'darwin', new Date(0x65000000 * 1000));
    expect(execFileSync('/usr/bin/xattr', ['-p', 'com.apple.quarantine', installer], { encoding: 'utf8' }).trim()).toBe(`0083;65000000;${BRAND.name};`);
    expect(readFileSync(installer, 'utf8')).toBe(BODY);
  });

  it('is the internet zone on Windows', async () => {
    const installer = file();
    await markAsDownload(installer, 'win32');
    expect(readFileSync(`${installer}:Zone.Identifier`, 'utf8')).toBe('[ZoneTransfer]\r\nZoneId=3\r\n');
    expect(readFileSync(installer, 'utf8')).toBe(BODY);
  });

  it('does not exist on Ubuntu', async () => {
    const installer = file();
    await markAsDownload(installer, 'linux');
    expect(readdirSync(path.dirname(installer))).toEqual(['installer']);
  });
});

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

  it('marks the installer as downloaded before it gets its name, so the system checks it when it is opened', async () => {
    const seen: { sum: string; others: string[] }[] = [];
    const { updates, folder } = setUp({}, async (file) => {
      seen.push({ sum: createHash('sha256').update(readFileSync(file)).digest('hex'), others: readdirSync(folder).filter((name) => name !== path.basename(file)) });
    });
    expect((await updates.download()).ok).toBe(true);
    expect(seen).toEqual([{ sum: SUM, others: [] }]);
  });

  it('keeps nothing when the installer cannot be marked', async () => {
    const { updates, folder } = setUp({}, async () => Promise.reject(new Error('not supported')));
    const result = await updates.download();
    expect(!result.ok && result.error).toMatch(/could not be marked/);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('rechecks and marks the installer in a chosen folder without a second download', async () => {
    const other = tempFolder();
    const marked: string[] = [];
    const { updates, folder, asked } = setUp({}, async (file) => {
      marked.push(path.dirname(file));
      if (path.dirname(file) !== other) throw new Error('unsupported drive');
    });
    const result = await updates.download(async () => other);
    expect(marked).toEqual([folder, other]);
    expect(readdirSync(folder)).toEqual([]);
    expect(asked.filter((address) => address === STORED)).toHaveLength(1);
    expect(result.ok && path.dirname(result.value)).toBe(other);
    expect(result.ok && readFileSync(result.value, 'utf8')).toBe(BODY);
    expect(readdirSync(other)).toHaveLength(1);
  });

  it('leaves neither installer behind if the second drive also refuses marking', async () => {
    const other = tempFolder();
    let attempts = 0;
    const { updates, folder } = setUp({}, async () => {
      attempts++;
      throw new Error('unsupported drive');
    });
    const result = await updates.download(async () => other);
    expect(attempts).toBe(2);
    expect(!result.ok && result.error).toMatch(/could not be marked/);
    expect(readdirSync(folder)).toEqual([]);
    expect(readdirSync(other)).toEqual([]);
  });

  it('rejects a partial file modified while the folder picker was open', async () => {
    const other = tempFolder();
    const { updates, folder } = setUp({}, async () => { throw new Error('unsupported drive'); });
    const result = await updates.download(async () => {
      writeFileSync(path.join(folder, readdirSync(folder)[0]!), 'changed');
      return other;
    });
    expect(!result.ok && result.error).toMatch(/checksum/);
    expect(readdirSync(folder)).toEqual([]);
    expect(readdirSync(other)).toEqual([]);
  });

  it('cleans up when the user cancels the folder picker', async () => {
    const { updates, folder } = setUp({}, async () => { throw new Error('unsupported drive'); });
    const result = await updates.download(async () => null);
    expect(!result.ok && result.error).toMatch(/cancelled/);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('never offers another folder for an invalid download', async () => {
    let offered = false;
    const { updates, folder } = setUp({ stored: () => new Response('different') });
    const result = await updates.download(async () => {
      offered = true;
      return null;
    });
    expect(!result.ok && result.error).toMatch(/checksum/);
    expect(offered).toBe(false);
    expect(readdirSync(folder)).toEqual([]);
  });

  it('keeps existing installers when saving to another folder', async () => {
    const other = tempFolder();
    const { name, ext } = path.parse(FILE);
    const previous = path.join(other, `${name}-2.0.0${ext}`);
    writeFileSync(previous, 'existing');
    const { updates } = setUp({}, async (file) => {
      if (path.dirname(file) !== other) throw new Error('unsupported drive');
    });
    expect(await updates.download(async () => other)).toEqual({ ok: true, value: path.join(other, `${name}-2.0.0-2${ext}`) });
    expect(readFileSync(previous, 'utf8')).toBe('existing');
  });

  it('gives a second request the download that is already running', async () => {
    const { updates, folder, asked } = setUp();
    const [first, second] = await Promise.all([updates.download(), updates.download()]);
    expect(first.ok).toBe(true);
    expect(second).toEqual(first);
    expect(asked.filter((address) => address === STORED)).toHaveLength(1);
    expect(readdirSync(folder)).toHaveLength(1);
    // A finished download does not block a later one.
    expect((await updates.download()).ok).toBe(true);
    expect(readdirSync(folder)).toHaveLength(2);
  });

  it('never shares an unfinished file with another copy of the app', async () => {
    const { updates, folder, again } = setUp();
    const results = await Promise.all([updates.download(), again().download()]);
    expect(results.every((result) => result.ok)).toBe(true);
    for (const name of readdirSync(folder)) expect(readFileSync(path.join(folder, name), 'utf8')).toBe(BODY);
  });

  it('removes what a download left behind when the app was closed, and nothing else', async () => {
    const { updates, folder } = setUp();
    mkdirSync(folder);
    const add = (name: string, minutesOld: number) => {
      const file = path.join(folder, name);
      writeFileSync(file, 'the');
      const time = new Date(Date.now() - minutesOld * 60_000);
      utimesSync(file, time, time);
      return name;
    };
    add(`${FILE}.11111111-1111-4111-8111-111111111111.part`, 60);
    const kept = [
      add(`${FILE}.22222222-2222-4222-8222-222222222222.part`, 5),
      add(`${FILE}.mine.part`, 60),
      add('other.dmg.33333333-3333-4333-8333-333333333333.part', 60),
      add(FILE, 60),
    ];
    const result = await updates.download();
    expect(result.ok).toBe(true);
    expect(readdirSync(folder).sort()).toEqual([...kept, path.basename(result.ok ? result.value : '')].sort());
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
