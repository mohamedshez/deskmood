import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHECKSUMS_FILE, DOWNLOADS } from '@deskmood/core';
import { checkMacRelease, checkTag, downloadVersion, publishedVersion, waitUntilLive } from '../../../tools/site-version.mjs';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8'));

/** Builds the module as if the website workflow had passed in these values. */
async function built(app?: string, commit?: string) {
  vi.stubEnv('NEXT_PUBLIC_APP_VERSION', app);
  vi.stubEnv('NEXT_PUBLIC_COMMIT', commit);
  vi.resetModules();
  return { ...(await import('./versions')), ...(await import('../app/version.json/route')) };
}
afterEach(() => vi.unstubAllEnvs());

describe('what the website says about versions', () => {
  it('links to the installer of the version it shows', async () => {
    const { installerLink } = await built('0.1.0');
    expect(installerLink('a.dmg')).toBe('https://github.com/mohamedshez/deskmood/releases/download/v0.1.0/a.dmg');
  });

  it.each([undefined, '', 'v0.1.0', '0.1', '0.1.0-beta', '0.1.0/../x'])('offers no installer when the version is %s', async (app) => {
    const { APP_VERSION, installerLink } = await built(app);
    expect([APP_VERSION, installerLink('a.dmg')]).toEqual([null, null]);
  });

  it('answers at /version.json', async () => {
    const website = read('apps/web/package.json').version;
    const full = await built('0.1.0', 'abc1234def5678abc1234def5678abc1234def56');
    expect(await full.GET().json()).toEqual({ website, app: '0.1.0', commit: 'abc1234' });
    const empty = await built(undefined, 'main');
    expect(await empty.GET().json()).toEqual({ website, app: null, commit: null });
  });
});

it('has one app version, and a lock file that agrees with every package', () => {
  const { version, packages } = read('package-lock.json');
  expect(read('package.json').version).toBe(read('apps/desktop/package.json').version);
  expect(version).toBe(read('package.json').version);
  for (const folder of ['', 'apps/desktop', 'apps/web', 'packages/core']) {
    expect(packages[folder].version, folder).toBe(read(`${folder || '.'}/package.json`).version);
  }
});

describe('the checks around an upload', () => {
  const names = [...Object.values(DOWNLOADS).map(({ file }) => file), CHECKSUMS_FILE];
  const release = (files: string[], tag_name = 'v0.1.0') => ({ tag_name, assets: files.map((name) => ({ name, state: 'uploaded' })) });

  it('serves one complete 0.1.2 release across all systems', async () => {
    const site = await built(downloadVersion(release(names, 'v0.1.2'), null) ?? undefined, 'abc1234');
    expect(await site.GET().json()).toEqual({ website: site.WEBSITE_VERSION, app: '0.1.2', commit: 'abc1234' });
    for (const file of names) {
      expect(site.installerLink(file)).toBe('https://github.com/mohamedshez/deskmood/releases/download/v0.1.2/' + file);
      expect(() => downloadVersion(release(names.filter((name) => name !== file), 'v0.1.2'), null)).toThrow(file);
    }
  });

  it('requires a public Mac release with its own image and checksum list', () => {
    const mac = DOWNLOADS['mac-arm64'].file;
    const valid = release([mac, CHECKSUMS_FILE], 'v0.1.2');
    expect(() => checkMacRelease(valid)).not.toThrow();
    for (const invalid of [null, { ...valid, draft: true }, { ...valid, prerelease: true },
      release([mac], 'v0.1.2'), release([CHECKSUMS_FILE], 'v0.1.2'), release(names, 'v0.1.2'),
      release([mac, CHECKSUMS_FILE], 'v0.1.0'), { ...valid, assets: valid.assets.map((a) => ({ ...a, state: 'starter' })) }]) {
      expect(() => checkMacRelease(invalid)).toThrow(/Mac 0.1.2/);
    }
  });

  it('selects separate Mac and Windows/Ubuntu downloads and checksums', async () => {
    const mac = DOWNLOADS['mac-arm64'].file;
    const full = release(names);
    const files = names.filter((file) => file !== mac);
    const split = release(files, 'v0.1.1');
    expect(downloadVersion(full, null)).toBe('0.1.0');
    expect(downloadVersion(full, { ...split, draft: true })).toBe('0.1.0');
    expect(downloadVersion(full, { ...split, prerelease: true })).toBe('0.1.0');
    expect(downloadVersion(release(names, 'v0.1.2'), split)).toBe('0.1.2');
    expect(() => downloadVersion(release(files), split)).toThrow(mac);
    expect(() => downloadVersion(full, release(names, 'v0.1.1'))).toThrow();
    for (const file of files) expect(() => downloadVersion(full, release(files.filter((n) => n !== file), 'v0.1.1'))).toThrow();
    const version = downloadVersion(full, split);
    expect(version).toBe('0.1.1');
    const site = await built(version ?? undefined);
    expect(await site.GET().json()).toMatchObject({ app: '0.1.1', mac: '0.1.2' });
    expect(site.installerLink(mac)).toContain('/v0.1.2/' + mac);
    expect(site.macChecksumLink).toContain('/v0.1.2/' + CHECKSUMS_FILE);
    for (const file of files) expect(site.installerLink(file)).toContain('/v0.1.1/' + file);
  });

  it('takes the version of a complete release only', () => {
    expect(publishedVersion(null)).toBeNull();
    expect(publishedVersion(release(names))).toBe('0.1.0');
    expect(() => publishedVersion(release(names, 'web-v0.2.0'))).toThrow('not an app version');
    for (const name of names) expect(() => publishedVersion(release(names.filter((n) => n !== name)))).toThrow(name);
    const unfinished = { tag_name: 'v0.1.0', assets: names.map((name) => ({ name, state: 'starter' })) };
    expect(() => publishedVersion(unfinished)).toThrow(CHECKSUMS_FILE);
  });

  it('refuses a website version that belongs to another commit', () => {
    const ref = { object: { sha: 'abc' } };
    expect(() => checkTag('web-v0.2.0', null, 'abc')).not.toThrow();
    expect(() => checkTag('web-v0.2.0', ref, 'abc')).not.toThrow();
    expect(() => checkTag('web-v0.2.0', ref, 'def')).toThrow('another commit');
  });

  it('waits for the new site, and says what it saw when it never comes', async () => {
    const expected = { website: '0.2.0', app: '0.1.1', commit: 'abc1234' };
    const answers = [() => Promise.reject(new Error('offline')), () => new Response('', { status: 404 }), () => Response.json({ ...expected, app: '0.1.0' }), () => Response.json(expected)];
    const fetch = vi.fn(async () => answers.shift()!());
    const pause = vi.fn(async () => {});
    await waitUntilLive(expected, { fetch, pause });
    expect(fetch).toHaveBeenCalledTimes(4);

    const old = async () => Response.json({ ...expected, commit: '0000000' });
    await expect(waitUntilLive(expected, { fetch: old, pause, tries: 2 })).rejects.toThrow('0000000');
  });
});
