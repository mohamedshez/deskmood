import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { DOWNLOADS, type DownloadId } from '@deskmood/core';

/** What the website shows. */
export type Totals = { downloads: number; thumbs: number };
export type TallyEvent = { event: 'download'; system: DownloadId } | { event: 'thumbs-up' };

/** What is kept: totals only, nothing about who pressed or when. */
type Tally = { downloads: Record<string, number>; thumbs: number };

/** One text document. `tag` names the version that was read, so a write can tell if someone else changed it. */
export type Store = {
  read: () => Promise<{ text: string; tag: string } | null>;
  /** Writes only over that version, or only if there is no document when `tag` is null. False: it changed, read again. */
  write: (text: string, tag: string | null) => Promise<boolean>;
};

const DOCUMENT = 'tally.json';
const ATTEMPTS = 6;

export function blobStore(abortSignal: AbortSignal): Store {
  /** Why the first document could not be made. The usual reason is that someone else just made it. */
  let refused: unknown;
  return {
    async read() {
      // Straight from storage: a cached copy would lose clicks. Uncompressed, so that the tag is the document's own.
      const found = await get(DOCUMENT, {
        access: 'private',
        useCache: false,
        headers: { 'accept-encoding': 'identity' },
        abortSignal,
      });
      if (!found) {
        if (refused) throw refused;
        return null;
      }
      const tag = found.blob.etag.replace(/^W\//, '');
      if (!found.stream || !tag) throw new Error('The tally came back without its text or tag');
      return { text: await new Response(found.stream).text(), tag };
    },
    async write(text, tag) {
      try {
        await put(DOCUMENT, text, {
          access: 'private',
          contentType: 'application/json',
          cacheControlMaxAge: 60,
          abortSignal,
          ...(tag ? { ifMatch: tag, allowOverwrite: true } : { allowOverwrite: false }),
        });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        // The package has no error of its own for "already exists". Reading again tells which it was.
        if (!tag && !abortSignal.aborted) {
          refused = error;
          return false;
        }
        throw error;
      }
    },
  };
}

export function memoryStore(text: string | null = null): Store {
  let version = 0;
  return {
    read: async () => (text === null ? null : { text, tag: String(version) }),
    write: async (next, tag) => {
      if (tag !== (text === null ? null : String(version))) return false;
      text = next;
      version += 1;
      return true;
    },
  };
}

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Throws on a damaged document, so that it is never replaced by a count starting again at zero. */
function parseTally(text: string): Tally {
  const value: unknown = JSON.parse(text);
  if (!isObject(value) || !isObject(value.downloads) || !isCount(value.thumbs)) throw new Error('Damaged tally');
  if (!Object.values(value.downloads).every(isCount)) throw new Error('Damaged tally');
  return { downloads: value.downloads as Record<string, number>, thumbs: value.thumbs };
}

const totals = ({ downloads, thumbs }: Tally): Totals => ({
  downloads: Object.values(downloads).reduce((sum, count) => sum + count, 0),
  thumbs,
});

async function load(store: Store): Promise<{ tally: Tally; tag: string | null }> {
  const found = await store.read();
  return found ? { tally: parseTally(found.text), tag: found.tag } : { tally: { downloads: {}, thumbs: 0 }, tag: null };
}

export const readTotals = async (store: Store): Promise<Totals> => totals((await load(store)).tally);

export async function count(store: Store, event: TallyEvent): Promise<Totals> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, Math.random() * 40 * 2 ** attempt));
    const { tally, tag } = await load(store);
    if (event.event === 'download') tally.downloads[event.system] = (tally.downloads[event.system] ?? 0) + 1;
    else tally.thumbs += 1;
    if (await store.write(JSON.stringify(tally), tag)) return totals(tally);
  }
  throw new Error('The tally kept changing');
}

/** Exactly the two events the website sends, or null. */
export function parseEvent(text: string): TallyEvent | null {
  if (text.length > 200) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  const { event, system, ...rest } = value;
  if (Object.keys(rest).length) return null;
  if (event === 'thumbs-up' && !('system' in value)) return { event };
  if (event === 'download' && typeof system === 'string' && Object.hasOwn(DOWNLOADS, system))
    return { event, system: system as DownloadId };
  return null;
}

/** Limits everyone together, so nothing about a visitor has to be remembered. */
export function eventLimit(most: number, milliseconds: number, now = Date.now): () => boolean {
  let since = -Infinity;
  let used = 0;
  return () => {
    if (now() - since >= milliseconds) {
      since = now();
      used = 0;
    }
    used += 1;
    return used <= most;
  };
}

const refuse = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

function fail(error: unknown): Response {
  console.error('The tally is unavailable:', error instanceof Error ? error.message : 'unknown error');
  return refuse(503);
}

export async function answerGet(request: Request, store: Store | null): Promise<Response> {
  // Every different query would be cached separately, and so read the store again.
  if (new URL(request.url).search) return refuse(400);
  if (!store) return refuse(503);
  try {
    return Response.json(await readTotals(store), {
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=60' },
    });
  } catch (error) {
    return fail(error);
  }
}

/** Browsers name the page's origin on every POST, and a page cannot change it. */
function fromThisSite(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  return !!host && (origin === `https://${host}` || (origin === `http://${host}` && host.startsWith('localhost:')));
}

export async function answerPost(request: Request, store: Store | null, allowed: () => boolean): Promise<Response> {
  if (!fromThisSite(request)) return refuse(403);
  const event = parseEvent(await request.text());
  if (!event) return refuse(400);
  if (!store) return refuse(503);
  if (!allowed()) return refuse(429);
  try {
    return Response.json(await count(store, event), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return fail(error);
  }
}
