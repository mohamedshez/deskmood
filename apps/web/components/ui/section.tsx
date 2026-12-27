import type { ReactNode } from 'react';

type HeadingProps = { id: string; title: string; lead?: ReactNode };

/** A centred heading with at most one sentence under it. `id` goes on the h2. */
export function SectionHeading({ id, title, lead }: HeadingProps) {
  return (
    <div className="mx-auto max-w-[44rem] text-center">
      <h2 id={id}>{title}</h2>
      {lead && <p className="mt-4 text-lead text-muted">{lead}</p>}
    </div>
  );
}

type SectionProps = HeadingProps & { grey?: boolean; children: ReactNode };

/**
 * One idea, full width, with its heading. `id` is the address (#id); the heading gets `id-title`.
 * The negative scroll margin puts its top edge, not a strip of the section before, at the top of the window.
 */
export function Section({ id, title, lead, grey = false, children }: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`-scroll-mt-24 py-(--section) ${grey ? 'bg-panel [--surface:light-dark(#fff,var(--fill))]' : ''}`}
    >
      <div className="wrap">
        <SectionHeading id={`${id}-title`} title={title} lead={lead} />
        <div className="mt-10 sm:mt-14">{children}</div>
      </div>
    </section>
  );
}
