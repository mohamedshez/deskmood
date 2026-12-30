'use client';

import { useRef, useState } from 'react';
import { matchesMacDownload } from '../lib/mac-file';
import { PillButton } from './ui/pill';

export function MacFileCheck({ digest }: { digest: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'checking' | 'match' | 'wrong' | 'error'>('idle');

  async function check(file: File) {
    setStatus('checking');
    try {
      setStatus(await matchesMacDownload(file, digest) ? 'match' : 'wrong');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="rounded-2xl bg-fill p-5">
      <p className="font-semibold">Check your Mac download</p>
      <p className="mt-1 mb-4 text-small">Choose the .dmg file. It stays on your Mac.</p>
      <input hidden ref={input} type="file" accept=".dmg" aria-label="Mac disk image" onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void check(file);
      }} />
      <PillButton disabled={status === 'checking'} onClick={() => {
        setStatus('idle');
        input.current?.click();
      }}>Choose a .dmg file</PillButton>
      <div role="status" className="text-small">
        {status === 'checking' && <p className="mt-3">Checking your file…</p>}
        {status === 'match' && <p className="mt-3">This file matches the published Mac download. Apple has not checked it for malware.</p>}
        {status === 'wrong' && <p className="mt-3">This file doesn’t match the current Mac download. Don’t open it. Download a fresh copy above.</p>}
        {status === 'error' && <p className="mt-3">Your browser couldn’t check the file. <a className="link" href="#check">Check it manually</a> before opening it.</p>}
      </div>
    </div>
  );
}
