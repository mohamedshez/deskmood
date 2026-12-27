import type { ReactNode } from 'react';

/** The top of every page except the first: a centred heading and one sentence. */
export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div id="content" className="wrap pt-16 pb-10 text-center sm:pt-24 sm:pb-14">
      <h1>{title}</h1>
      <p className="mx-auto mt-5 max-w-[38ch] text-lead text-muted">{children}</p>
    </div>
  );
}
