'use client';

import Link from 'next/link';
import { BRAND, DOWNLOADS, latestDownload, type DownloadId } from '@deskmood/core';
import { useVisitor } from '../lib/use-visitor';
import { installerFor } from '../lib/visitor-system';

const ALL = Object.keys(DOWNLOADS) as DownloadId[];

/** The button names the visitor's system. Its space is reserved, so nothing moves when it does. */
export function DownloadChoice() {
  const visitor = useVisitor();
  const id = visitor && installerFor(visitor);
  const button =
    'flex min-h-22 w-full sm:min-h-17 max-w-96 flex-col justify-center rounded-control bg-on-paint px-6 py-3 text-paint hover:underline underline-offset-4';
  const note = 'flex min-h-17 max-w-96 items-center border-2 px-4 py-2 font-semibold';

  return (
    <div className="mt-6">
      {visitor?.system === 'phone' ? (
        <p className={note}>{BRAND.name} runs on computers, not phones. Open this page on yours to download it.</p>
      ) : visitor?.intel ? (
        <p className={note}>There is no version for Macs with Intel yet. {BRAND.name} needs Apple silicon.</p>
      ) : id ? (
        <a href={latestDownload(DOWNLOADS[id].file)} className={button}>
          <span className="text-lg leading-tight font-bold">Download for {DOWNLOADS[id].label}</span>
          <span className="text-[0.9375rem] leading-snug">{DOWNLOADS[id].needs}</span>
        </a>
      ) : (
        <Link href="/download/" className={button}>
          <span className="text-lg leading-tight font-bold">Download {BRAND.name}</span>
          <span className="text-[0.9375rem] leading-snug">Mac, Windows and Ubuntu</span>
        </Link>
      )}
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] leading-relaxed font-medium">
        {ALL.map((other) => (
          <li key={other}>
            <a href={latestDownload(DOWNLOADS[other].file)} className="link py-1">
              {DOWNLOADS[other].label}
            </a>
          </li>
        ))}
        <li>
          <Link href="/download/" className="link py-1">
            How to install
          </Link>
        </li>
      </ul>
    </div>
  );
}
