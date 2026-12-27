import type { ReactNode } from 'react';

/** One topic of a text page: its heading on the left, the text on the right. */
export function Topic({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-12 gap-y-5 border-t border-line py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.75fr)] lg:py-16"
    >
      <h2 id={id} className="scroll-mt-6 text-[clamp(1.625rem,1.2rem+1.6vw,2.25rem)]">
        {title}
      </h2>
      <div className="flex max-w-[66ch] min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-6 marker:font-semibold marker:text-muted">{children}</ol>;
}

/** Something to type or paste. Long file names wrap. */
export function Command({ children }: { children: string }) {
  return (
    <pre className="bg-panel break-words whitespace-pre-wrap px-4 py-3">
      <code className="font-sans font-medium">{children}</code>
    </pre>
  );
}
