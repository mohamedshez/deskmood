import { useId, type ReactNode } from 'react';

/**
 * The large rounded surface the product stands on, painted in the chosen look.
 * Anything laid over it must be a child, or the repaint covers it for a moment.
 */
export function Stage({ className = '', children }: { className?: string; children: ReactNode }) {
  const name = `stage${useId().replace(/\W/g, '')}`;
  return (
    <div className={`painted stage rounded-card ${className}`} style={{ viewTransitionName: name }}>
      {children}
    </div>
  );
}
