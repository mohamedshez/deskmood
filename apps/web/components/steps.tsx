import type { ReactNode } from 'react';

/** One topic of a text page: its heading, then the text, in one readable column. */
export function Topic({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-[44rem] border-t border-line py-10 sm:py-12">
      <h2 id={id} className="text-[1.625rem] leading-tight tracking-[-0.015em]">
        {title}
      </h2>
      <div className="mt-4 flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-6 marker:font-semibold marker:text-muted">{children}</ol>;
}

/** Something to type or paste. Long file names wrap. */
export function Command({ children }: { children: string }) {
  return (
    <pre className="rounded-inner bg-fill px-4 py-3 break-words whitespace-pre-wrap">
      <code className="font-sans font-medium">{children}</code>
    </pre>
  );
}
