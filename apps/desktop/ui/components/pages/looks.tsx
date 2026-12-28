'use client';

import { useState } from 'react';
import { Copy, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { WALLPAPER_SIZES, BUILT_IN_LOOKS, CATEGORIES, GALLERY, type Category, type Look } from '@deskmood/core';
import { useAppState, useRun, useSave, useStore } from '../../lib/app';
import { dateAndTime, fileName } from '../../lib/format';
import { copyOf, newLook, toggleFavourite } from '../../lib/looks';
import { done, putBack } from '../../lib/put-back';
import { Button, Cards, Check, Choice, ErrorText, IconButton, PageTitle, Section } from '../controls';
import { LookEditor } from '../look-editor';
import { LookTile } from '../look-tile';
import { useUndo } from '../undo';

export function Looks() {
  const { settings } = useAppState();
  const [editing, setEditing] = useState<Look | null>(null);
  const { customLooks } = settings;

  return (
    <div className="page">
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <PageTitle note="Press a look to apply it. Copy any look to make your own.">Looks</PageTitle>
        <Button kind="main" className="mb-6" onClick={() => setEditing(newLook())}>
          <Plus size={16} aria-hidden />
          Make a look
        </Button>
      </div>

      <LookSheet title="Yours" looks={customLooks} custom onEdit={setEditing} />
      <LookSheet title="Included" looks={BUILT_IN_LOOKS} onEdit={setEditing} />

      <Cards>
        <ApplyChoices />
        <OwnPicture />
        <PutBack />
      </Cards>
      <Gallery />
      {editing && <LookEditor key={editing.id} start={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ApplyChoices() {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const { wallpaper, systemAppearance } = settings.apply;
  return (
    <Section title="Applying a look changes" className="lg:col-span-2">
      <fieldset>
        <legend className="sr-only">What applying a look changes</legend>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
          <Check label="Wallpaper" checked={wallpaper} onChange={(on) => void save({ apply: { wallpaper: on } })} />
          <Check
            label="The system’s light or dark setting"
            checked={systemAppearance}
            onChange={(on) => void save({ apply: { systemAppearance: on } })}
          />
        </div>
      </fieldset>
      {!wallpaper && !systemAppearance && <p className="text-small text-muted">Only the widgets and this window will change.</p>}
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}

type SheetProps = {
  title: string;
  looks: readonly Look[];
  custom?: boolean;
  onEdit: (look: Look) => void;
};

function LookSheet({ title, looks, custom = false, onEdit }: SheetProps) {
  const { settings } = useAppState();
  const { save, error } = useSave();
  const store = useStore();
  const offerUndo = useUndo();
  const { customLooks, favourites } = settings;

  async function remove(look: Look) {
    const wasActive = settings.activeLookId === look.id;
    const at = customLooks.findIndex((l) => l.id === look.id);
    const favouriteAt = favourites.indexOf(look.id);
    // Other changes may be saved before the undo, so it adds the look to what is there by then.
    const undo = async () => {
      const now = store.getState()?.settings;
      if (!now || now.customLooks.some((l) => l.id === look.id)) return done;
      const restored = await store.save({
        customLooks: putBack(now.customLooks, look, at),
        ...(favouriteAt >= 0 && !now.favourites.includes(look.id) && { favourites: putBack(now.favourites, look.id, favouriteAt) }),
      });
      const latest = store.getState()?.settings;
      if (!restored.ok || !wasActive || !latest || latest.activeLookId || latest.picture !== settings.picture) return restored;
      return store.api.applyLook(look.id);
    };
    const result = await save({
      customLooks: customLooks.filter((l) => l.id !== look.id),
      favourites: favourites.filter((f) => f !== look.id),
    });
    if (result.ok) offerUndo({ text: `${look.name} was deleted.`, undo });
  }

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lead font-bold">{title}</h2>
      {looks.length === 0 && <p className="text-muted">None yet. Start from scratch, or copy one of the looks below.</p>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-4">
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

function Gallery() {
  const { api } = useStore();
  const { busy, run, error } = useRun();
  const { picture } = useAppState().settings;
  const selected = GALLERY.find(({ id }) => picture?.replaceAll('\\', '/').endsWith(`/gallery/${id}.jpg`));
  const [preset, setPreset] = useState('');
  const [category, setCategory] = useState<Category>(selected?.category ?? 'Space');
  return (
    <section className="my-8">
      <h2 className="mb-3 text-lead font-bold">Wallpaper gallery</h2>
      <Choice<Category> legend="Wallpaper category" hideLegend value={category}
        options={CATEGORIES.map((label) => ({ label, value: label }))} onChange={setCategory} />
      <div className="my-4 flex flex-wrap items-center gap-3">
        <label className="flex max-w-full flex-wrap items-center gap-2 font-semibold">
          Wallpaper size
          <select className="min-h-11 max-w-full rounded-control bg-transparent px-2 ring-1" disabled={busy}
            value={preset} onChange={(event) => setPreset(event.target.value)}>
            <option value="">Apply original to desktop</option>
            {WALLPAPER_SIZES.map(({ id, label }) => <option key={id} value={id}>Save PNG · {label}</option>)}
          </select>
        </label>
        {preset && <Button disabled={busy} onClick={() => void run(() => api.saveWallpaper(null, preset))}>Save your own picture</Button>}
      </div>
      <p className="mb-4 text-small text-muted">{preset
        ? 'Choose a wallpaper to save a copy. Your desktop stays as it is.'
        : 'Choose a wallpaper to apply it. Your look still colours the widgets.'}</p>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {GALLERY.filter((item) => item.category === category).map(({ id, name, credit }) => (
          <button key={id} type="button" disabled={busy} aria-label={name}
            aria-pressed={selected?.id === id}
            className="rounded-control text-left aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-4"
            onClick={() => void run(() => preset ? api.saveWallpaper(id, preset) : api.applyGalleryPhoto(id))}>
            <span className="block aspect-video rounded-control bg-cover bg-center" style={{ backgroundImage: `url(/preview/${id}.jpg)` }} />
            <span className="mt-2 block font-semibold">{name}</span>
            <span className="block text-small text-muted">{credit}</span>
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

function OwnPicture() {
  const { api } = useStore();
  const { settings, currentLook, effects } = useAppState();
  const { picture } = settings;
  // A rule can be in effect without its look, after the original desktop was put back.
  const covered = currentLook !== null && currentLook.id === effects.lookId && settings.apply.wallpaper;
  const { run, error, busy } = useRun();
  return (
    <Section title="Your own picture" note="Choose a local picture. We’ll check its fit before applying it. The look still colours the widgets." className="self-stretch">
      {picture && (
        <p>
          {covered ? 'A rule has changed the look. Your picture, ' : 'The wallpaper is '}
          <strong className="font-semibold break-all">{fileName(picture)}</strong>
          {covered ? ', comes back when the rule ends.' : '.'}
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
    <Section title="Your original desktop" className="self-stretch">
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
