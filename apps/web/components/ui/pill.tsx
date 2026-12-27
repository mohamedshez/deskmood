import Link from 'next/link';
import type { ComponentProps } from 'react';

const KINDS = {
  /** The main action. One per view. */
  filled: 'border-transparent bg-accent text-on-accent hover:underline',
  outlined: 'border-edge hover:border-ink',
  grey: 'border-transparent bg-fill hover:underline',
};

const SIZES = {
  small: 'min-h-11 px-5 py-2 text-small',
  large: 'min-h-14 px-7 py-3',
  /** For one icon. Give the button an aria-label. */
  round: 'size-11',
};

type Shape = { kind?: keyof typeof KINDS; size?: keyof typeof SIZES };

/** The look of a pill, for the rare thing that is neither a button nor a link. */
export function pillClass({ kind = 'outlined', size = 'small' }: Shape = {}): string {
  return `inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border text-center leading-tight font-semibold underline-offset-4 disabled:cursor-default disabled:border-transparent disabled:bg-fill disabled:text-muted disabled:no-underline ${KINDS[kind]} ${SIZES[size]}`;
}

export function PillButton({ kind, size, className = '', ...rest }: Shape & ComponentProps<'button'>) {
  return <button type="button" className={`${pillClass({ kind, size })} ${className}`} {...rest} />;
}

export function PillLink({ kind, size, className = '', ...rest }: Shape & ComponentProps<typeof Link>) {
  return <Link className={`${pillClass({ kind, size })} ${className}`} {...rest} />;
}
