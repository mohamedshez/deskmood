'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { WALLPAPER_SIZES, findLook, resolveEffects, type WidgetId } from '@deskmood/core';
import { clockFor, EXAMPLES, factsFor, type Moment } from '../../lib/example-rules';
import { useScreenSize } from '../../lib/use-screen-size';
import { PATTERN_NAMES } from '../../lib/words';
import { useLook } from '../look-provider';
import { Painting } from '../painting';
import { PillButton } from '../ui/pill';
import { Section } from '../ui/section';
import { DesktopStage, SHOWN_FIRST } from './desktop-stage';
import { LookPanel, PatternPanel, RulesPanel, WallpaperPanel, WidgetsPanel, type Stripes } from './panels';
import { repaint } from './repaint';
import styles from './studio.module.css';

const rules = EXAMPLES.map(({ rule }) => rule);

const PARTS = ['look', 'pattern', 'widgets', 'rules', 'wallpaper'] as const;
type Part = (typeof PARTS)[number];

const NAMES: Record<Part, string> = {
  look: 'Look',
  pattern: 'Pattern',
  widgets: 'Widgets',
  rules: 'Rules',
  wallpaper: 'Wallpaper',
};

const NONE: ReadonlySet<never> = new Set();

function toggled<T>(set: ReadonlySet<T>, item: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
}

type OptionProps = { part: Part; value?: string; open: boolean; toggle: () => void; children: ReactNode };

/** A pill that opens in place into a card. */
function Option({ part, value, open, toggle, children }: OptionProps) {
  return (
    <div id={`studio-${part}`} data-open={open || undefined} className={styles.option}>
      <h3>
        <button type="button" className={styles.pill} aria-expanded={open} aria-controls={`studio-${part}-panel`} onClick={toggle}>
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <circle cx="14" cy="14" r="13" />
            <path d="M14 8.5v11M8.5 14h11" />
          </svg>
          <span className={styles.name}>{NAMES[part]}</span>
          {value && <span className={styles.value}>{value}</span>}
        </button>
      </h3>
      <div id={`studio-${part}-panel`} className={styles.panel} inert={!open}>
        <div>
          <div className={styles.content}>{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Where the options sit below the stage, opening one can push it out of sight. This brings it back once it has grown. */
function useKeepInView(open: Part | null) {
  const before = useRef(open);
  useEffect(() => {
    if (before.current === open) return;
    before.current = open;
    const option = open && document.getElementById(`studio-${open}`);
    if (!option || !matchMedia('(width < 56rem)').matches) return;
    let current = true;
    const moving = (option.parentElement ?? option).getAnimations({ subtree: true });
    void Promise.allSettled(moving.map(({ finished }) => finished)).then(() => {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!current) return;
      // A card taller than the room below the stage starts at its top.
      const above = parseFloat(getComputedStyle(option).scrollMarginTop) + 96;
      const fits = above + option.offsetHeight + 16 <= innerHeight;
      option.scrollIntoView({ block: fits ? 'nearest' : 'start', behavior: still ? 'instant' : 'smooth' });
    });
    return () => {
      current = false;
    };
  }, [open]);
}

/** The viewer: one desktop, and five things to change about it. */
export function Studio() {
  const { look, chooseLook } = useLook();
  const screen = useScreenSize();
  const [preset, setPreset] = useState('');
  const size = WALLPAPER_SIZES.find(({ id }) => id === preset) ?? screen;
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  useEffect(() => () => {
    if (photo?.src.startsWith('blob:')) URL.revokeObjectURL(photo.src);
  }, [photo]);
  const [open, setOpen] = useState<Part | null>('look');
  // Changes belong to one look: choosing another starts from its own pattern and position.
  const [changes, setChanges] = useState<{ lookId: string; stripes: Partial<Stripes> }>({ lookId: look.id, stripes: {} });
  const [widgets, setWidgets] = useState<ReadonlySet<WidgetId>>(SHOWN_FIRST);
  const [moments, setMoments] = useState<ReadonlySet<Moment>>(NONE);
  useKeepInView(open);

  const drawn = useMemo(
    () => (changes.lookId === look.id ? { ...look, ...changes.stripes } : look),
    [look, changes],
  );
  // The pretending lasts while its card is open, so the other cards always act on the visitor's own desktop.
  const pretended = open === 'rules' ? moments : NONE;
  const effects = resolveEffects({ rules, paused: false }, factsFor(pretended));
  const shown = findLook(effects.lookId) ?? drawn;

  const show = (part: Part | null) => {
    const paints = moments.has('evening') && (part === 'rules') !== (open === 'rules');
    if (paints) repaint(() => setOpen(part));
    else setOpen(part);
  };
  const step = (by: 1 | -1) => {
    const at = open ? PARTS.indexOf(open) : by === 1 ? -1 : 0;
    return PARTS[(at + by + PARTS.length) % PARTS.length] as Part;
  };
  const change = (part: Partial<Stripes>) => {
    const apply = () =>
      setChanges((before) => ({ lookId: look.id, stripes: { ...(before.lookId === look.id && before.stripes), ...part } }));
    // A slider is followed at once. A new pattern is painted on.
    if (part.pattern) repaint(apply);
    else apply();
  };
  const reset = () => {
    if (drawn !== look) repaint(() => setChanges({ lookId: look.id, stripes: {} }));
  };
  const pretend = (moment: Moment) => {
    const apply = () => setMoments((before) => toggled(before, moment));
    if (moment === 'evening') repaint(apply);
    else apply();
  };

  const option = (part: Part) => ({ part, open: open === part, toggle: () => show(open === part ? null : part) });
  const saving = open === 'wallpaper';

  return (
    <Section
      id="studio"
      grey
      title="Try it before you download"
      lead="The stripes and the rules here run on the same code as the app."
    >
      <div className={styles.viewer}>
        <div className={styles.show}>
          <DesktopStage look={shown} widgets={effects.widgetsHidden || saving ? NONE : widgets} time={clockFor(pretended)}>
            <div className={styles.picture} data-on={saving || undefined}>
              <div className={styles.frame} style={{ '--ratio': size.width / size.height } as CSSProperties}>
                {photo ? (
                  <svg viewBox={`0 0 ${size.width} ${size.height}`} role="img" aria-label="Wallpaper preview">
                    <image href={photo.src} width={size.width} height={size.height} preserveAspectRatio="xMidYMid slice" />
                  </svg>
                ) : <Painting look={drawn} width={size.width} height={size.height} />}
              </div>
            </div>
          </DesktopStage>
        </div>

        <div className={styles.options}>
          <Option {...option('look')} value={look.name}>
            <LookPanel look={look} choose={chooseLook} />
            <PillButton onClick={() => {
              show('wallpaper');
              document.querySelector<HTMLButtonElement>('#studio-wallpaper h3 button')?.focus();
            }}>Choose a picture</PillButton>
          </Option>
          <Option {...option('pattern')} value={PATTERN_NAMES[drawn.pattern]}>
            <PatternPanel look={look} drawn={drawn} change={change} reset={reset} />
          </Option>
          <Option {...option('widgets')} value={widgets.size ? `${widgets.size} showing` : 'None showing'}>
            <WidgetsPanel on={widgets} toggle={(id) => setWidgets((before) => toggled(before, id))} />
          </Option>
          <Option {...option('rules')}>
            <RulesPanel moments={moments} toggle={pretend} effects={effects} look={shown} />
          </Option>
          <Option {...option('wallpaper')}>
            <WallpaperPanel screen={screen} preset={preset} setPreset={setPreset} look={drawn} size={size} photo={photo} select={setPhoto} />
          </Option>
        </div>

        <div className={`${styles.under} flex items-center justify-between gap-6`}>
          <p className="text-small text-muted">
            {saving ? 'The picture, in the shape of this screen.' : 'A drawing, with example figures.'}
          </p>
          <div className="flex gap-2">
            {([-1, 1] as const).map((by) => (
              <PillButton
                key={by}
                size="round"
                kind="grey"
                aria-label={`${by === 1 ? 'Next' : 'Previous'}: ${NAMES[step(by)]}`}
                onClick={() => show(step(by))}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 fill-none stroke-current stroke-2">
                  <path d={by === 1 ? 'm8 4 6 6-6 6' : 'm12 4-6 6 6 6'} />
                </svg>
              </PillButton>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}
