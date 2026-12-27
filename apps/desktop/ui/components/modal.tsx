'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './controls';

type Props = { title: string; onClose: () => void; children: ReactNode; className?: string };

/** A native modal dialog, open for as long as it is mounted. An element with data-focus-first gets the focus. */
export function Modal({ title, onClose, children, className = 'w-[32rem]' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-focus-first]')?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`max-h-[calc(100dvh-3rem)] max-w-[calc(100vw-3rem)] overflow-y-auto rounded-card border border-line bg-card p-6 ${className}`}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <h1 id={heading} className="display text-[1.375rem] leading-tight">
          {title}
        </h1>
        <IconButton label="Close" onClick={onClose} className="-mt-1 -mr-1">
          <X size={18} aria-hidden />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
