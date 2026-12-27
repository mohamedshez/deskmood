import { APP_VERSION, COMMIT, WEBSITE_VERSION } from '../../lib/versions';

export const dynamic = 'force-static';

/** Says which version is live. The website workflow waits for it after an upload. */
export const GET = () => Response.json({ website: WEBSITE_VERSION, app: APP_VERSION, commit: COMMIT });
