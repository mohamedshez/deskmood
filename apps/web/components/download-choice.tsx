'use client';

import { BRAND, DOWNLOADS, type DownloadId } from '@deskmood/core';
import { useVisitor } from '../lib/use-visitor';
import { APP_VERSION, installerLink } from '../lib/versions';
import { installerFor } from '../lib/visitor-system';
import { ON_A_PHONE, ON_AN_INTEL_MAC, RELEASES_URL, SYSTEMS } from '../lib/words';
import { DownloadCount, useTally } from './tally';
import { Card } from './ui/card';
import { pillClass, PillLink } from './ui/pill';

const ALL = Object.keys(DOWNLOADS) as DownloadId[];

/** A plain link to the installer. The count is sent on the side, and the download never waits for it. */
function DownloadButton({ id, main = false }: { id: DownloadId; main?: boolean }) {
  const { countDownload } = useTally();
  const href = installerLink(DOWNLOADS[id].file);
  const size = main ? 'large' : 'small';

  if (!href) return <span className={`${pillClass({ kind: 'grey', size })} pointer-events-none text-muted`}>Not published yet</span>;
  return (
    <a
      href={href}
      onClick={() => countDownload(id)}
      aria-label={`Download for ${DOWNLOADS[id].label}`}
      className={pillClass({ kind: main ? 'filled' : 'outlined', size })}
    >
      Download
    </a>
  );
}

function ReleasesLink() {
  return (
    <a href={RELEASES_URL} className="link">
      Releases on GitHub
    </a>
  );
}

/** The first page's button. Its space is reserved, so nothing moves when the visitor's system is known. */
export function DownloadChoice() {
  const visitor = useVisitor();
  const id = visitor && installerFor(visitor);

  return (
    <div className="flex min-h-24 flex-col items-center justify-center gap-2">
      {id ? (
        <>
          <DownloadButton id={id} main />
          <p className="text-small text-muted">
            {APP_VERSION ? `For ${SYSTEMS[id].name}` : <ReleasesLink />}
            {APP_VERSION && id === 'mac-arm64' && <span className="block max-w-[42ch]">{SYSTEMS[id].installNote}{' '}
              <a href="/download/#mac" className="link font-semibold">Mac installation help</a></span>}
          </p>
        </>
      ) : visitor?.system === 'phone' || visitor?.intel ? (
        <p className="max-w-[46ch] font-semibold">{visitor.intel ? ON_AN_INTEL_MAC : ON_A_PHONE}</p>
      ) : (
        <>
          <PillLink href="/download/" kind="filled" size="large">
            Download
          </PillLink>
          <p className="text-small text-muted">For macOS, Windows and Ubuntu</p>
        </>
      )}
    </div>
  );
}

/** The visitor's own system in one large card, then the others. Until the system is known, the Mac comes first. */
export function DownloadCards() {
  const visitor = useVisitor();
  const id = visitor ? installerFor(visitor) : 'mac-arm64';
  const others = ALL.filter((other) => other !== id);

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <Card className="flex flex-col items-center gap-3 py-12 text-center sm:py-16">
        {id ? (
          <>
            <h2>
              {BRAND.name} for {SYSTEMS[id].name}
            </h2>
            <p className="text-muted">{SYSTEMS[id].needs}</p>
            <div className="mt-5">
              <DownloadButton id={id} main />
            </div>
            {!APP_VERSION && (
              <p className="text-small text-muted">
                <ReleasesLink />
              </p>
            )}
            <DownloadCount />
            <p className="mt-4 max-w-[52ch] text-small">
              {SYSTEMS[id].installNote}{' '}
              <a href={`#${SYSTEMS[id].guide}`} className="link font-semibold">
                See the steps
              </a>
            </p>
          </>
        ) : (
          <>
            <h2>
              {visitor?.system === 'phone' ? 'For computers' : visitor?.intel ? 'Not for this Mac yet' : 'Choose your system'}
            </h2>
            <p className="max-w-[46ch] text-lead text-muted">
              {visitor?.system === 'phone'
                ? ON_A_PHONE
                : visitor?.intel
                  ? ON_AN_INTEL_MAC
                  : 'This page could not tell which system you have.'}
            </p>
            <DownloadCount />
          </>
        )}
      </Card>

      <ul className={`grid gap-4 sm:gap-5 ${others.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {others.map((other) => (
          <Card as="li" key={other} className="flex flex-col items-start gap-1">
            <h3>{SYSTEMS[other].name}</h3>
            <p className="text-muted">{SYSTEMS[other].needs}</p>
            <p className="mt-2 mb-5 text-small text-muted">
              {SYSTEMS[other].installNote}{' '}
              <a href={`#${SYSTEMS[other].guide}`} aria-label={`See the steps for ${SYSTEMS[other].name}`} className="link">
                See the steps
              </a>
            </p>
            <div className="mt-auto">
              <DownloadButton id={other} />
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}
