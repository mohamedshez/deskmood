import Link from 'next/link';
import { BRAND } from '@deskmood/core';
import { DownloadChoice } from './download-choice';
import { DesktopStage } from './studio/desktop-stage';
import { DownloadCount, ThumbsUp } from './tally';

export function Hero() {
  return (
    <div id="content" className="wrap pt-14 pb-(--section) text-center sm:pt-20">
      <p className="text-lead font-semibold">{BRAND.name}</p>
      <h1 className="mx-auto mt-2 max-w-[12em]">{BRAND.tagline}</h1>
      <p className="mx-auto mt-5 max-w-[42ch] text-lead text-muted">
        A wallpaper, widgets and sounds that belong together. Free, for Mac, Windows and Ubuntu.
      </p>
      <div className="mt-7">
        <DownloadChoice />
      </div>
      <Link href="/download/" className="link inline-flex min-h-11 items-center text-small">
        All downloads
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-small empty:hidden">
        <DownloadCount />
        <ThumbsUp />
      </div>
      <div className="mt-10 text-left sm:mt-12">
        <DesktopStage appOpen />
      </div>
    </div>
  );
}
