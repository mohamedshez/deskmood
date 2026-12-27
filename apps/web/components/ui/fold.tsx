'use client';

import { useEffect, useRef, type ReactNode } from 'react';

type Props = { id?: string; title: string; open?: boolean; children: ReactNode };

/**
 * A folded row with a rule above and below. It opens by itself when the address ends in #id,
 * or in the id of anything inside it. Link to it on the same page with a plain <a href="#id">.
 */
export function Fold({ id, title, open = false, children }: Props) {
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const reveal = () => {
      const target = document.getElementById(location.hash.slice(1));
      if (!details.current || !target || !details.current.contains(target)) return;
      details.current.open = true;
      target.scrollIntoView();
    };
    reveal();
    addEventListener('hashchange', reveal);
    return () => removeEventListener('hashchange', reveal);
  }, []);

  return (
    // The browser may have opened it for the address before React starts, which is not a mismatch.
    <details ref={details} open={open} suppressHydrationWarning className="fold -mt-px border-y border-line">
      <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-6 py-4 text-lead font-semibold underline-offset-4 hover:underline">
        {title}
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-current stroke-2 text-muted">
          <path d="m4 7 6 6 6-6" />
        </svg>
      </summary>
      {/* The address points inside the row, which is what makes browsers open it. The margin keeps its title in view. */}
      <div id={id} className="flex max-w-[66ch] scroll-mt-20 flex-col gap-4 pb-8">
        {children}
      </div>
    </details>
  );
}
