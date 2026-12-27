'use client';

import { useMemo, type ReactNode } from 'react';
import { composeSurface } from '../lib/composition';
import { useLook } from './look-provider';
import { Painting } from './painting';
import { SiteHeader } from './site-header';

/** The painted top of every page except the first, with stripes beside the words or, on a narrow screen, below them. */
export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  const { look } = useLook();
  const strip = useMemo(() => composeSurface(look, 'strip'), [look]);

  return (
    <div className="painted">
      <SiteHeader />
      <div id="content" className="gutter pt-10 pb-10 md:w-[54%] md:pt-14 md:pb-16">
        <h1 className="max-w-[5em] text-[clamp(2.5rem,2rem+4.4vw,6rem)] leading-[0.95] tracking-[-0.03em]">{title}</h1>
        <p className="mt-4 max-w-[36ch] text-[1.125rem] font-medium">{children}</p>
      </div>
      <Painting {...strip} className="block h-32 w-full md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[46%]" />
    </div>
  );
}
