import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_ORIGIN, exportFile, pagePolicy, serveExport } from './protocol';
import { tempFolder } from './testing/folder';

const root = path.resolve('/export');

describe('exportFile', () => {
  it.each([
    ['/', 'index.html'],
    ['/widget/?id=clock', 'widget/index.html'],
    ['/_next/static/a%20b.js', '_next/static/a b.js'],
    ['/a/../index.html#top', 'index.html'],
  ])('finds %s', (address, file) => expect(exportFile(root, APP_ORIGIN + address)).toBe(path.join(root, file)));

  it.each([
    `${APP_ORIGIN}/%2e%2e%2fsecret`,
    `${APP_ORIGIN}/a/..%2f..%2fsecret`,
    `${APP_ORIGIN}/..%5c..%5csecret`,
    `${APP_ORIGIN}/C:%5cWindows`,
    `${APP_ORIGIN}/%00`,
    `${APP_ORIGIN}/%E0%A4%A`,
    'app://other/index.html',
    'https://deskmood/index.html',
    'file:///etc/hosts',
    'nonsense',
  ])('refuses %s', (address) => expect(exportFile(root, address)).toBeNull());
});

describe('pagePolicy', () => {
  it('allows the scripts written in the page by hash, and no other inline script', () => {
    const hash = createHash('sha256').update('start()').digest('base64');
    const policy = pagePolicy('<script src="/a.js"></script><script async>start()</script>');
    expect(policy).toContain(`script-src 'self' 'sha256-${hash}';`);
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toMatch(/script-src[^;]*unsafe/);
  });
});

describe('serveExport', () => {
  const setUp = () => {
    const folder = tempFolder();
    mkdirSync(path.join(folder, 'widget'));
    writeFileSync(path.join(folder, 'widget', 'index.html'), '<p>Hello</p>');
    writeFileSync(path.join(folder, 'a.js'), '1');
    return serveExport(folder);
  };

  it('sends pages with a policy and files with their type', async () => {
    const serve = setUp();
    const page = await serve(new Request(`${APP_ORIGIN}/widget/?id=note`));
    expect(await page.text()).toBe('<p>Hello</p>');
    expect(page.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect((await serve(new Request(`${APP_ORIGIN}/a.js`))).headers.get('content-type')).toMatch('text/javascript');
  });

  it('answers 404 for folders, missing files and anything but GET', async () => {
    const serve = setUp();
    expect((await serve(new Request(`${APP_ORIGIN}/widget`))).status).toBe(404);
    expect((await serve(new Request(`${APP_ORIGIN}/none.js`))).status).toBe(404);
    expect((await serve(new Request(`${APP_ORIGIN}/a.js`, { method: 'POST', body: 'x' }))).status).toBe(404);
  });
});
