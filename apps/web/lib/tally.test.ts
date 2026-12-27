import { BlobError, BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerGet, answerPost, blobStore, count, eventLimit, memoryStore, parseEvent, readTotals, type Store } from './tally';

vi.mock('@vercel/blob', async (original) => ({ ...(await original<object>()), get: vi.fn(), put: vi.fn() }));

const SITE = 'https://deskmood.shez.app';
const THUMB = '{"event":"thumbs-up"}';
const MAC = '{"event":"download","system":"mac-arm64"}';
const always = () => true;

const post = (body: string, headers: Record<string, string> = { origin: SITE }) =>
  new Request(`${SITE}/api/tally/`, { method: 'POST', body, headers: { host: 'deskmood.shez.app', ...headers } });
const view = (query = '') => new Request(`${SITE}/api/tally/${query}`);

const broken: Store = {
  read: () => Promise.reject(new Error('down')),
  write: () => Promise.reject(new Error('down')),
};

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => void vi.resetAllMocks());

describe('counting', () => {
  it('starts at zero and keeps each system apart', async () => {
    const store = memoryStore();
    expect(await readTotals(store)).toEqual({ downloads: 0, thumbs: 0 });
    await count(store, { event: 'download', system: 'mac-arm64' });
    await count(store, { event: 'download', system: 'linux-x64' });
    expect(await count(store, { event: 'thumbs-up' })).toEqual({ downloads: 2, thumbs: 1 });
    expect(JSON.parse((await store.read())!.text)).toEqual({ downloads: { 'mac-arm64': 1, 'linux-x64': 1 }, thumbs: 1 });
  });

  it.each([
    ['the first two ever', null, 2],
    ['two on an existing document', '{"downloads":{"mac-arm64":5},"thumbs":0}', 7],
  ])('counts both of two writers at once: %s', async (_, text, expected) => {
    const store = memoryStore(text);
    await Promise.all([
      count(store, { event: 'download', system: 'mac-arm64' }),
      count(store, { event: 'download', system: 'mac-arm64' }),
    ]);
    expect((await readTotals(store)).downloads).toBe(expected);
  });

  it('gives up instead of overwriting when the document keeps changing', async () => {
    const store: Store = { ...memoryStore(), write: async () => false };
    await expect(count(store, { event: 'thumbs-up' })).rejects.toThrow('kept changing');
  });
});

describe('the answers', () => {
  it('returns the totals, kept briefly at the edge', async () => {
    const answer = await answerGet(view(), memoryStore('{"downloads":{"mac-arm64":2,"windows-x64":1},"thumbs":4}'));
    expect(await answer.json()).toEqual({ downloads: 3, thumbs: 4 });
    expect(answer.headers.get('cache-control')).toContain('s-maxage=60');
  });

  it('does not read the store for an address with a query', async () => {
    expect((await answerGet(view('?1'), broken)).status).toBe(400);
  });

  it('counts a press and returns the new totals, never cached', async () => {
    const answer = await answerPost(post(MAC), memoryStore(), always);
    expect(await answer.json()).toEqual({ downloads: 1, thumbs: 0 });
    expect(answer.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['no store', null],
    ['a failing store', broken],
  ])('says 503 without numbers with %s', async (_, store) => {
    for (const answer of [await answerGet(view(), store), await answerPost(post(THUMB), store, always)]) {
      expect(answer.status).toBe(503);
      expect(await answer.text()).toBe('');
      expect(answer.headers.get('cache-control')).toBe('no-store');
    }
  });

  it.each(['', '{', '[]', '{"downloads":{},"thumbs":-1}', '{"downloads":{"mac-arm64":"9"},"thumbs":0}', '{"downloads":[],"thumbs":0}'])(
    'leaves a damaged document as it is: %s',
    async (text) => {
      const store = memoryStore(text);
      expect((await answerGet(view(), store)).status).toBe(503);
      expect((await answerPost(post(THUMB), store, always)).status).toBe(503);
      expect((await store.read())!.text).toBe(text);
    },
  );

  it.each([
    ['another website', { origin: 'https://example.com' }],
    ['a name that only starts the same', { origin: `${SITE}.example.com` }],
    ['a hidden origin', { origin: 'null' }],
    ['plain http', { origin: 'http://deskmood.shez.app' }],
    ['no origin', {}],
  ])('refuses %s', async (_, headers) => {
    const store = memoryStore();
    expect((await answerPost(post(THUMB, headers as Record<string, string>), store, always)).status).toBe(403);
    expect(await store.read()).toBeNull();
  });

  it('refuses a wrong body', async () => {
    expect((await answerPost(post('{"event":"thumbs-down"}'), memoryStore(), always)).status).toBe(400);
  });

  it('refuses presses above the limit, then allows them again', async () => {
    let now = 0;
    const allowed = eventLimit(2, 1000, () => now);
    const store = memoryStore();
    const press = async () => (await answerPost(post(THUMB), store, allowed)).status;
    expect([await press(), await press(), await press()]).toEqual([200, 200, 429]);
    now = 1000;
    expect(await press()).toBe(200);
    expect((await readTotals(store)).thumbs).toBe(3);
  });
});

describe('parseEvent', () => {
  it('accepts the two events', () => {
    expect(parseEvent(THUMB)).toEqual({ event: 'thumbs-up' });
    expect(parseEvent(MAC)).toEqual({ event: 'download', system: 'mac-arm64' });
  });

  it.each([
    '',
    'null',
    '[]',
    '{}',
    '{"event":"download"}',
    '{"event":"download","system":"toString"}',
    '{"event":"download","system":["mac-arm64"]}',
    '{"event":"thumbs-up","system":"mac-arm64"}',
    '{"event":"thumbs-up","by":100}',
    `${THUMB}${' '.repeat(200)}`,
  ])('refuses %s', (text) => {
    expect(parseEvent(text)).toBeNull();
  });
});

describe('blobStore', () => {
  const store = () => blobStore(new AbortController().signal);
  const found = (text: string, etag: string) =>
    vi.mocked(get).mockResolvedValueOnce({
      statusCode: 200,
      stream: new Response(text).body!,
      headers: new Headers(),
      blob: { etag },
    } as Awaited<ReturnType<typeof get>>);

  it('reads past the cache and writes over that version only', async () => {
    found('{"downloads":{},"thumbs":1}', 'W/"a"');
    expect(await count(store(), { event: 'thumbs-up' })).toEqual({ downloads: 0, thumbs: 2 });
    expect(vi.mocked(get).mock.calls[0]![1]).toMatchObject({ access: 'private', useCache: false });
    expect(vi.mocked(put).mock.calls[0]).toMatchObject([
      'tally.json',
      '{"downloads":{},"thumbs":2}',
      { access: 'private', ifMatch: '"a"', allowOverwrite: true },
    ]);
  });

  it('reads again when someone else wrote first', async () => {
    found('{"downloads":{},"thumbs":1}', '"a"');
    found('{"downloads":{},"thumbs":2}', '"b"');
    vi.mocked(put).mockRejectedValueOnce(new BlobPreconditionFailedError());
    expect((await count(store(), { event: 'thumbs-up' })).thumbs).toBe(3);
  });

  it('never overwrites when it found no document, and reads again if one appeared', async () => {
    vi.mocked(get).mockResolvedValueOnce(null);
    found('{"downloads":{},"thumbs":1}', '"a"');
    vi.mocked(put).mockRejectedValueOnce(new BlobError('This blob already exists'));
    expect((await count(store(), { event: 'thumbs-up' })).thumbs).toBe(2);
    expect(vi.mocked(put).mock.calls[0]![2]).toMatchObject({ allowOverwrite: false });
  });

  it('says why the first document could not be made', async () => {
    vi.mocked(get).mockResolvedValue(null);
    vi.mocked(put).mockRejectedValueOnce(new BlobError('Access denied'));
    await expect(count(store(), { event: 'thumbs-up' })).rejects.toThrow('Access denied');
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('passes other failures on', async () => {
    found('{"downloads":{},"thumbs":1}', '"a"');
    vi.mocked(put).mockRejectedValueOnce(new BlobError('Suspended'));
    await expect(count(store(), { event: 'thumbs-up' })).rejects.toThrow('Suspended');
  });
});
