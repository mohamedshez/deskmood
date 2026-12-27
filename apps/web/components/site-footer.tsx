import Link from 'next/link';
import { BRAND } from '@deskmood/core';

export function SiteFooter() {
  return (
    <footer className="painted gutter mt-auto flex flex-wrap items-baseline justify-between gap-x-10 gap-y-4 py-10 text-[0.9375rem] font-medium">
      <p>
        {BRAND.name}. {BRAND.tagline}
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        <li>
          <Link href="/download/" className="link py-1">
            Download
          </Link>
        </li>
        <li>
          <Link href="/privacy/" className="link py-1">
            Privacy
          </Link>
        </li>
        <li>
          <a href={BRAND.repoUrl} className="link py-1">
            Source
          </a>
        </li>
        <li>
          <a href={`${BRAND.repoUrl}/issues`} className="link py-1">
            Report a problem
          </a>
        </li>
      </ul>
    </footer>
  );
}
