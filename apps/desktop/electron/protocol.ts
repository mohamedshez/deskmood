import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { BRAND } from '@deskmood/core';
import { isInside } from './files';

export const SCHEME = 'app';
export const APP_ORIGIN = `${SCHEME}://${BRAND.slug}`;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/** The exported file an address stands for, or null when it points anywhere else. */
export function exportFile(root: string, address: string): string | null {
  let url: URL;
  let name: string;
  try {
    url = new URL(address);
    name = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (url.protocol !== `${SCHEME}:` || url.host !== BRAND.slug || /[\\\0:]/.test(name)) return null;
  const file = path.resolve(root, `.${name.endsWith('/') ? `${name}index.html` : name}`);
  return isInside(path.resolve(root), file) ? file : null;
}

/**
 * Next puts small scripts inside the page to start it. Naming each one by its hash lets exactly those run,
 * and nothing that was added later. Styles may be inline, because React writes style attributes, which have
 * no hash and cannot run code.
 */
export function pagePolicy(html: string): string {
  const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  const hashes = new Set(scripts.map(([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`));
  return [
    `default-src 'none'`,
    ['script-src', `'self'`, ...hashes].join(' '),
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `worker-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'none'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}

const isFile = async (file: string) => (await stat(file).catch(() => null))?.isFile() ?? false;

/** Serves the exported interface, and nothing else, to our own windows. */
export const serveExport =
  (root: string) =>
  async (request: Request): Promise<Response> => {
    const file = exportFile(root, request.url);
    if (request.method !== 'GET' || !file || !(await isFile(file))) return new Response('Not found', { status: 404 });
    const headers = new Headers({
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-cache',
    });
    const body = await readFile(file);
    if (path.extname(file) === '.html') headers.set('content-security-policy', pagePolicy(body.toString('utf8')));
    return new Response(new Uint8Array(body), { headers });
  };
