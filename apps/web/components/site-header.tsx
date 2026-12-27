import Link from 'next/link';
import { BRAND } from '@deskmood/core';

/** Sits on a painted surface. */
export function SiteHeader() {
  return (
    <header className="gutter flex flex-wrap items-baseline gap-x-6 gap-y-1 pt-5 text-[0.9375rem] font-medium">
      <Link href="/" className="on-base py-1 text-[1.375rem] font-extrabold tracking-tight [font-stretch:122%]">
        {BRAND.name}
      </Link>
      <nav aria-label="Main">
        <ul className="flex gap-x-5">
          <li>
            <Link href="/download/" className="link on-base py-1">
              Download
            </Link>
          </li>
          <li>
            <Link href="/privacy/" className="link on-base py-1">
              Privacy
            </Link>
          </li>
          <li>
            <a href={BRAND.repoUrl} className="link on-base py-1">
              Source
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
