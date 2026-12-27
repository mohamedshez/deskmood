import type { ReactNode } from 'react';

type Props = { as?: 'div' | 'li' | 'article'; title?: string; className?: string; children: ReactNode };

/** Grey on a white section, white on a grey one. */
export function Card({ as: Tag = 'div', title, className = '', children }: Props) {
  return (
    <Tag className={`min-w-0 rounded-card bg-surface p-6 sm:p-8 ${className}`}>
      {title && <h3 className="mb-2">{title}</h3>}
      {children}
    </Tag>
  );
}
