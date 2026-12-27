'use client';

import { useState } from 'react';
import { Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { BUILT_IN_LOOKS, type Look } from '@livery/core';
import { useAppState, useRun, useSave, useStore } from '../../lib/app';
import { dateAndTime, fileName } from '../../lib/format';
import { copyOf, newLook, toggleFavourite } from '../../lib/looks';
import { Button, Check, ErrorText, IconButton, PageTitle, Section } from '../controls';
import { LookEditor } from '../look-editor';
import { LookTile } from '../look-tile';
import { useUndo } from '../undo';

export function Looks() {
  const { settings } = useAppState();
  const [editing, setEditing] = useState<Look | null>(null);
  const { customLooks } = settings;

  return (
    <div className="page">
      <PageTitle note="Press a look to apply it. Copy any look to make your own.">Looks</PageTitle>
      <ApplyChoices />

      <LookSheet title="Yours" looks={customLooks} custom onEdit={setEditing}>
        <Button onClick={() => setEditing(newLook())}>
          <Plus size={16} aria-hidden />
          Make a look
        </Button>
      </LookSheet>
      <LookSheet title="Included" looks={BUILT_IN_LOOKS} onEdit={setEditing} />

      <OwnPicture />
      <PutBack />
      {editing && <LookEditor key={editing.id} start={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ApplyChoices() {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const { wallpaper, systemAppearance } = settings.apply;
  return (
    <fieldset className="mb-10 border-y border-line py-4">
      <legend className="sr-only">What applying a look changes</legend>
      <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
        <span aria-hidden className="font-semibold">
          Applying a look changes
        </span>
        <Check label="Wallpaper" checked={wallpaper} onChange={(on) => void save({ apply: { wallpaper: on } })} />
        <Check
          label="The system’s light or dark setting"
          checked={systemAppearance}
          onChange={(on) => void save({ apply: { systemAppearance: on } })}
        />
      </div>
      {!wallpaper && !systemAppearance && <p className="mt-1 text-small text-muted">Only the widgets and this window will change.</p>}
      <ErrorText>{error}</ErrorText>
    </fieldset>
  );
}

type SheetProps = {
  title: string;
  looks: readonly Look[];
  custom?: boolean;
  onEdit: (look: Look) => void;
  children?: React.ReactNode;
};

function LookSheet({ title, looks, custom = false, onEdit, children }: SheetProps) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const store = useStore();
  const offerUndo = useUndo();
  const { customLooks, favourites } = settings;

  async function remove(look: Look) {
    const before = { customLooks, favourites };
    const result = await save({
      customLooks: customLooks.filter((l) => l.id !== look.id),
      favourites: favourites.filter((f) => f !== look.id),
    });
    if (result.ok) offerUndo({ text: `${look.name} was deleted.`, undo: () => store.save(before) });
  }

  return (
    <section className="mb-12">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-4">
        <h2 className="text-lead font-bold">{title}</h2>
        {children}
      </div>
      {looks.length === 0 && <p className="text-muted">None yet. Start from scratch here, or copy one of the looks below.</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-x-5 gap-y-6">
        {looks.map((look) => (
          <LookTile key={look.id} look={look}>
            <IconButton
              label={`Keep ${look.name} in favourites`}
              aria-pressed={favourites.includes(look.id)}
              onClick={() => void save({ favourites: toggleFavourite(settings, look.id) })}
              className="aria-pressed:text-ink"
            >
              <Star size={17} aria-hidden fill={favourites.includes(look.id) ? 'currentColor' : 'none'} />
            </IconButton>
            <IconButton label={`Copy and edit ${look.name}`} onClick={() => onEdit(copyOf(look))}>
              <Copy size={16} aria-hidden />
            </IconButton>
            {custom && (
              <>
                <IconButton label={`Edit ${look.name}`} onClick={() => onEdit(look)}>
                  <Pencil size={16} aria-hidden />
                </IconButton>
                <IconButton label={`Delete ${look.name}`} onClick={() => void remove(look)}>
                  <Trash2 size={16} aria-hidden />
                </IconButton>
              </>
            )}
          </LookTile>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

function OwnPicture() {
  const { api } = useStore();
  const { picture } = useAppState().settings;
  const { run, error, busy } = useRun();
  return (
    <Section title="Your own picture" note="The look still colours the widgets.">
      {picture && (
        <p>
          The wallpaper is <strong className="font-semibold break-all">{fileName(picture)}</strong>.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} onClick={() => void run(() => api.choosePicture())}>
          {picture ? 'Use a different picture' : 'Use a picture'}
        </Button>
        {picture && (
          <Button disabled={busy} onClick={() => void run(() => api.clearPicture())}>
            Go back to the painted wallpaper
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}

function PutBack() {
  const { api } = useStore();
  const { original } = useAppState();
  const { run, error, busy } = useRun();
  return (
    <Section title="Your original desktop">
      {original ? (
        <>
          <p className="max-w-[62ch]">
            Recorded on {dateAndTime(original.recordedAt)}, before the first change.{' '}
            {!original.canRestoreWallpaper &&
              'The wallpaper you had is one that apps cannot fully put back. You will need to choose it again in the system wallpaper settings.'}
          </p>
          <Button disabled={busy} onClick={() => void run(() => api.restoreOriginal())}>
            Put my original desktop back
          </Button>
        </>
      ) : (
        <p className="text-muted">Nothing to put back. It is recorded just before the first look is applied.</p>
      )}
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}
