'use client';

import { useEffect, useRef, useState } from 'react';
import { useAppState, useSave } from '../lib/app';
import { ErrorText } from './controls';

const NOTE_LIMIT = 2000;

/** Saves shortly after typing stops, and at once when the field is left. */
export function NoteField({ className }: { className: string }) {
  const { note } = useAppState().settings;
  const { save, error } = useSave();
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function commit(text: string) {
    clearTimeout(timer.current);
    void save({ note: text });
    setDraft(null);
  }

  return (
    <>
      <textarea
        aria-label="Note"
        placeholder="Write a note"
        maxLength={NOTE_LIMIT}
        className={className}
        value={draft ?? note}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(text), 400);
        }}
        onBlur={() => draft !== null && commit(draft)}
      />
      <ErrorText>{error}</ErrorText>
    </>
  );
}
