'use client';

import { useState } from 'react';
import type { Platform, UpdateInfo } from '@deskmood/core';
import { useAppState, useRun, useStore } from '../../lib/app';
import { fileName, fileSize } from '../../lib/format';
import { Button, ErrorText, LinkButton, Section } from '../controls';

const WARNING: Record<Platform, string> = {
  macos: 'macOS will say it cannot check the app, because it is not signed with a paid certificate. You can allow it in System Settings, under Privacy and Security.',
  windows: 'Windows will show a blue “Windows protected your PC” message, because the installer is not signed with a paid certificate. Choose “More info”, then “Run anyway”.',
  linux: 'Ubuntu may say the package comes from an unknown source, because it is not from the Ubuntu store.',
};

export function Updates() {
  const { api } = useStore();
  const { version } = useAppState();
  const { run, error, busy } = useRun();
  const [info, setInfo] = useState<UpdateInfo | null>(null);

  async function check() {
    const result = await run(() => api.checkForUpdate());
    setInfo(result.ok ? result.value : null);
  }

  return (
    <Section title="Updates" note="Checked only when you ask." className="self-stretch">
      <div className="flex flex-wrap items-center gap-4">
        <Button disabled={busy} onClick={() => void check()}>
          {busy ? 'Checking' : 'Check for an update'}
        </Button>
        <p className="text-small text-muted">Version {version}</p>
        <p role="status">
          {info && (info.newer ? `Version ${info.latest} is out.` : 'You have the latest version.')}
        </p>
      </div>
      <ErrorText>{error}</ErrorText>
      {info?.newer && <NewVersion info={info} />}
    </Section>
  );
}

function NewVersion({ info }: { info: UpdateInfo }) {
  const { api } = useStore();
  const { platform } = useAppState();
  const { run, error, busy } = useRun();
  const [saved, setSaved] = useState<string | null>(null);

  async function download() {
    setSaved(null);
    const result = await run(() => api.downloadUpdate());
    if (result.ok) setSaved(fileName(result.value));
  }

  return (
    <div className="space-y-3">
      {info.asset ? (
        <>
          <p className="max-w-[62ch]">
            Deskmood checks the installer against its published fingerprint and saves it in Downloads. If that drive cannot store
            security information, you can choose another folder. You open the installer yourself.
          </p>
          <p className="max-w-[62ch]">{WARNING[platform]}</p>
          <Button kind="main" disabled={busy} onClick={() => void download()}>
            {busy ? 'Downloading' : `Download version ${info.latest} (${fileSize(info.asset.bytes)})`}
          </Button>
        </>
      ) : (
        <p>This version has no installer for this computer.</p>
      )}
      <p role="status">{saved && `${saved} was saved and its fingerprint matches.`}</p>
      <ErrorText>{error}</ErrorText>
      <LinkButton onClick={() => void run(() => api.openLink('releases'))}>See what changed</LinkButton>
    </div>
  );
}
