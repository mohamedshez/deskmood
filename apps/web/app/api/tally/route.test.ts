import { get } from '@vercel/blob';
import { afterEach, expect, it, vi } from 'vitest';
import { GET } from './route';

vi.mock('@vercel/blob', async (original) => ({ ...(await original<object>()), get: vi.fn(async () => null), put: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it.each([
  ['the live website with a connected store', 'production', 'store_1', 200],
  ['a preview, which must not touch the real numbers', 'preview', 'store_1', 503],
  ['a website without a store', 'production', undefined, 503],
])('chooses the store for %s', async (_, kind, id, status) => {
  vi.stubEnv('VERCEL_ENV', kind);
  vi.stubEnv('BLOB_STORE_ID', id);
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', undefined);
  expect((await GET(new Request('https://deskmood.shez.app/api/tally/'))).status).toBe(status);
  expect(get).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
});
