'use client';

import { useState } from 'react';
import { useRun, useStore } from '../../lib/app';
import { fileName } from '../../lib/format';
import { Button, ErrorText, Section } from '../controls';
import { Modal } from '../modal';

export function Report() {
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const [text, setText] = useState<string | null>(null);

  async function open() {
    const result = await run(() => api.getReport());
    if (result.ok) setText(result.value);
  }

  return (
    <Section title="Report" note="Useful when you ask for help." className="self-stretch">
      <p className="max-w-[62ch]">
        A short text about this computer and what works on it. It leaves out names, notes, private paths and your programs. You see it
        before it is saved.
      </p>
      <Button disabled={busy} onClick={() => void open()}>
        Show the report
      </Button>
      <ErrorText>{error}</ErrorText>
      {text !== null && <ReportText text={text} onClose={() => setText(null)} />}
    </Section>
  );
}

function ReportText({ text, onClose }: { text: string; onClose: () => void }) {
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const [message, setMessage] = useState('');

  async function save() {
    const result = await run(() => api.saveReport());
    if (result.ok && result.value) setMessage(`Saved as ${fileName(result.value)}.`);
  }

  return (
    <Modal title="Report" onClose={onClose} className="w-[44rem]">
      <pre tabIndex={0} aria-label="Report text" className="max-h-[50vh] overflow-auto rounded-control border border-line bg-panel p-4 font-sans text-small whitespace-pre-wrap">
        {text}
      </pre>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button kind="main" disabled={busy} onClick={() => void save()}>
          Save as a file
        </Button>
        <Button onClick={onClose}>Close</Button>
        <p role="status">{message}</p>
      </div>
      <ErrorText>{error}</ErrorText>
    </Modal>
  );
}
