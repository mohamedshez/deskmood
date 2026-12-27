'use client';

import { useMemo } from 'react';
import { BRAND } from '@deskmood/core';
import { composeSurface } from '../lib/composition';
import { DownloadChoice } from './download-choice';
import { LookPicker } from './look-picker';
import { useLook } from './look-provider';
import { OnPaint } from './on-paint';
import { Painting } from './painting';
import { SiteHeader } from './site-header';

export function Hero() {
  const { look } = useLook();
  const wide = useMemo(() => composeSurface(look, 'wide'), [look]);
  const strip = useMemo(() => composeSurface(look, 'strip'), [look]);

  return (
    <div className="flex min-h-svh flex-col">
      <div className="painted flex grow flex-col">
        <Painting {...wide} fit="xMaxYMax slice" className="max-lg:hidden" />
        <SiteHeader />
        <div id="content" className="gutter flex flex-col gap-7 lg:grow pt-6 lg:gap-0 lg:pt-8">
          <h1 className="max-w-[7.6em] text-[clamp(2.75rem,min(8.75vw,(100svh-33rem)/2.76),8.75rem)] leading-[0.92] tracking-[-0.03em]">
            <OnPaint>{BRAND.tagline}</OnPaint>
          </h1>
          <div className="masked flex max-w-136 grow flex-col justify-end pb-8 lg:pt-10 lg:pb-9">
            <p className="text-[1.125rem] leading-[1.5] font-medium lg:text-[1.25rem]">
              {BRAND.name} gives a computer a wallpaper, widgets and sounds that belong together. Free, for Mac, Windows
              and Ubuntu.
            </p>
            <DownloadChoice />
          </div>
        </div>
        <Painting {...strip} fit="xMaxYMax slice" className="block min-h-[min(40vw,16rem)] w-full grow basis-0 lg:hidden" />
      </div>
      <LookPicker />
    </div>
  );
}
