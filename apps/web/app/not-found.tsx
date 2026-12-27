import Link from 'next/link';
import type { Metadata } from 'next';
import { PageTitle } from '../components/page-title';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main>
      <PageTitle title="No page here">The address may be mistyped, or the page has moved.</PageTitle>
      <p className="wrap pb-(--section) text-center text-lead">
        <Link href="/" className="link font-semibold">
          Go to the first page
        </Link>{' '}
        or{' '}
        <Link href="/download/" className="link font-semibold">
          download the app
        </Link>
        .
      </p>
    </main>
  );
}
