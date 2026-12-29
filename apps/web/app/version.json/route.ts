import { APP_VERSION, MAC_VERSION, COMMIT, WEBSITE_VERSION } from '../../lib/versions';

export const dynamic = 'force-static';

/** Says which version is live. The website workflow waits for it after an upload. */
export const GET = () => Response.json({ website: WEBSITE_VERSION, app: APP_VERSION, ...(MAC_VERSION !== APP_VERSION && { mac: MAC_VERSION }), commit: COMMIT });
