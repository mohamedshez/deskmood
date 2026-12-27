'use client';

import { useAppState } from '../../lib/app';
import { NoteField } from '../note-field';
import type { FaceProps } from './widget-face';

export function NoteFace({ live }: FaceProps) {
  const { note } = useAppState().settings;
  if (live) {
    return <NoteField className="size-full resize-none bg-transparent px-4 py-3.5 outline-offset-[-6px] outline-current placeholder:text-current" />;
  }
  return <p className="size-full overflow-hidden px-4 py-3.5 break-words whitespace-pre-wrap">{note || 'Nothing written yet.'}</p>;
}
