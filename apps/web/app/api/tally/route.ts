import { answerGet, answerPost, blobStore, eventLimit, memoryStore, type Store } from '../../../lib/tally';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const whileDeveloping = process.env.NODE_ENV === 'development' ? memoryStore() : null;

/** Far above real use, and a ceiling on what a flood can add or cost. Each running copy of the function has its own. */
const allowed = eventLimit(60, 60_000);

/** Only the live website may touch the real numbers. */
function store(): Store | null {
  if (whileDeveloping) return whileDeveloping;
  const { VERCEL_ENV, BLOB_STORE_ID, BLOB_READ_WRITE_TOKEN } = process.env;
  if (VERCEL_ENV && VERCEL_ENV !== 'production') return null;
  return BLOB_STORE_ID || BLOB_READ_WRITE_TOKEN ? blobStore(AbortSignal.timeout(8000)) : null;
}

export const GET = (request: Request) => answerGet(request, store());
export const POST = (request: Request) => answerPost(request, store(), allowed);
