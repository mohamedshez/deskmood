'use client';

import { useState } from 'react';
import type { BackupPreview } from '@deskmood/core';
import { useRun, useStore } from '../../lib/app';
import { dateAndTime, fileName } from '../../lib/format';
import { Button, ErrorText, Section } from '../controls';
import { Modal } from '../modal';

export function Backup() {
  const { api } = useStore();
  const { run, error, busy } = useRun();
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<BackupPreview | null>(null);

  async function save() {
    const result = await run(() => api.saveBackup());
    if (result.ok && result.value) setMessage(`Saved as ${fileName(result.value)}.`);
  }

  async function read() {
    setMessage('');
    const result = await run(() => api.readBackup());
    if (result.ok) setPreview(result.value);
  }

  return (
    <Section title="Backup" note="One file with your looks, rules, widgets, sounds and note." className="self-stretch">
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={busy} onClick={() => void save()}>
          Save a backup
        </Button>
        <Button disabled={busy} onClick={() => void read()}>
          Restore from a file
        </Button>
        <p role="status">{message}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      {preview && (
        <Restore
          preview={preview}
          onClose={(restored) => {
            setPreview(null);
            if (restored) setMessage('Restored.');
          }}
        />
      )}
    </Section>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Restore({ preview, onClose }: { preview: BackupPreview; onClose: (restored: boolean) => void }) {
  const { api } = useStore();
  const { run, error, busy } = useRun();

  async function restore() {
    const result = await run(() => api.restoreBackup(preview.token));
    if (result.ok) onClose(true);
  }

  return (
    <Modal title="Restore this backup?" onClose={() => onClose(false)}>
      <p>
        Saved on {dateAndTime(preview.createdAt)} by version {preview.appVersion}. It holds:
      </p>
      <ul className="my-3 list-disc pl-5">
        <li>{count(preview.customLooks, 'look of your own', 'looks of your own')}</li>
        <li>{count(preview.rules, 'rule', 'rules')}</li>
        <li>{count(preview.widgetsOn, 'widget turned on', 'widgets turned on')}</li>
      </ul>
      <p>This replaces your settings now. A copy of them is saved in the data folder first.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button kind="danger" disabled={busy} onClick={() => void restore()}>
          Replace my settings
        </Button>
        <Button data-focus-first onClick={() => onClose(false)}>
          Cancel
        </Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </Modal>
  );
}
