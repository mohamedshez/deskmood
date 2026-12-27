import Link from 'next/link';
import { BRAND } from '@deskmood/core';

export function NotYet() {
  return (
    <section aria-labelledby="not-yet" className="gutter border-t border-line py-20 md:py-28">
      <h2 id="not-yet">Not in this version</h2>
      <p className="mt-5 max-w-[62ch]">
        Keyboard and case lighting, the sign-in screen, mouse pointers, Discord, music controls, frame rates in games,
        phones, and syncing between computers.
      </p>
      <p className="mt-4 max-w-[62ch]">
        The code is public under the MIT licence. You can{' '}
        <a href={BRAND.repoUrl} className="link font-semibold">
          read it on GitHub
        </a>
        , or{' '}
        <a href={`${BRAND.repoUrl}/issues`} className="link font-semibold">
          tell us what is missing
        </a>
        .
      </p>
      <p className="mt-10">
        <Link
          href="/download/"
          className="inline-block rounded-control bg-accent px-6 py-3.5 text-lg font-bold text-on-accent underline-offset-4 hover:underline"
        >
          Download {BRAND.name}
        </Link>
      </p>
    </section>
  );
}
