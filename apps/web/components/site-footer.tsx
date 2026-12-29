import Link from 'next/link';
import { BRAND } from '@deskmood/core';
import { APP_VERSION, MAC_VERSION, COMMIT, WEBSITE_VERSION } from '../lib/versions';

const link = 'inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-panel text-small text-muted">
      <div className="wrap flex flex-wrap justify-between gap-x-10 gap-y-2 py-8">
        <ul aria-label="Versions" className="flex flex-wrap items-center gap-x-6 tabular-nums">
          <li>
            {/* The tag is made last, once this site is live. The commit is there from the start, and is the same code. */}
            <a href={`${BRAND.repoUrl}/tree/${COMMIT ?? `web-v${WEBSITE_VERSION}`}`} className={link}>
              Website {WEBSITE_VERSION}
            </a>
          </li>
          <li>
            {APP_VERSION ? (
              <a href={`${BRAND.repoUrl}/releases/tag/v${APP_VERSION}`} className={link}>
                {MAC_VERSION === APP_VERSION ? 'App' : 'Windows & Ubuntu'} {APP_VERSION}
              </a>
            ) : (
              'App not published yet'
            )}
          </li>
          {MAC_VERSION && MAC_VERSION !== APP_VERSION && (
            <li>
              <a href={`${BRAND.repoUrl}/releases/tag/v${MAC_VERSION}`} className={link}>
                Mac {MAC_VERSION}
              </a>
            </li>
          )}
        </ul>
        <ul aria-label="More" className="flex flex-wrap items-center gap-x-6">
          <li>
            <Link href="/download/" className={link}>
              Download
            </Link>
          </li>
          <li>
            <Link href="/privacy/" className={link}>
              Privacy
            </Link>
          </li>
          <li>
            <a href={BRAND.repoUrl} className={link}>
              Source
            </a>
          </li>
          <li>
            <a href={`${BRAND.repoUrl}/issues`} className={link}>
              Report a problem
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
