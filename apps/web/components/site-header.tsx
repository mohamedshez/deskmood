'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BRAND } from '@deskmood/core';
import { APP_VERSION } from '../lib/versions';
import { PillLink } from './ui/pill';

/** Floats at the top of every page. The layout renders it, so pages do not. */
export function SiteBar() {
  const downloading = usePathname().startsWith('/download');
  return (
    <header className="floating-bar sticky top-3 z-10 mx-auto mt-3 flex w-[min(100%-1.5rem,62rem)] items-center justify-between gap-3 rounded-full border border-line py-1.5 pr-1.5 pl-5 text-small max-[24rem]:pl-4">
      <p className="flex min-w-0 items-center gap-2.5">
        <Link href="/" className="flex min-h-11 items-center gap-2 text-[1.125rem] font-semibold tracking-[-0.02em]">
          <Image src="/midnight.png" alt="" width={32} height={32} unoptimized className="flex-none" />
          <span className="max-[26rem]:sr-only">{BRAND.name}</span>
        </Link>
        {APP_VERSION && (
          <span className="text-muted tabular-nums max-[30rem]:hidden">
            <span className="sr-only">App version </span>
            {APP_VERSION}
          </span>
        )}
      </p>
      <nav aria-label="Main">
        <ul className="flex items-center gap-1">
          <li>
            <Link href="/#studio" className="flex min-h-11 items-center px-3 font-medium underline-offset-4 hover:underline max-[24rem]:px-2 sm:px-4">
              Studio
            </Link>
          </li>
          <li>
            {downloading ? (
              <Link href="/download/" aria-current="page" className="flex min-h-11 items-center px-3 font-semibold sm:px-4">
                Download
              </Link>
            ) : (
              <PillLink href="/download/" kind="filled" className="max-[24rem]:px-4">
                Download
              </PillLink>
            )}
          </li>
        </ul>
      </nav>
    </header>
  );
}
