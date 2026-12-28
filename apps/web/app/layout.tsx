import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { BRAND } from '@deskmood/core';
import { LookProvider } from '../components/look-provider';
import { SiteFooter } from '../components/site-footer';
import { SiteBar } from '../components/site-header';
import { TallyProvider } from '../components/tally';
import { DESCRIPTION } from '../lib/words';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });

const title = `${BRAND.name}: ${BRAND.tagline.replace(/\.$/, '').toLowerCase()}`;

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.site),
  title: { default: title, template: `%s | ${BRAND.name}` },
  description: DESCRIPTION,
  applicationName: BRAND.name,
  icons: { icon: { url: '/midnight-64.png', type: 'image/png', sizes: '64x64' }, apple: '/apple-icon.png' },
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    title,
    description: DESCRIPTION,
    url: '/',
    images: [{ url: '/share.png', width: 1200, height: 630, alt: `${BRAND.name} — ${BRAND.tagline}` }],
  },
  twitter: { card: 'summary_large_image' },
};

/** The same two values as --paper in globals.css. */
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0d0e0f' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <LookProvider>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-paper"
          >
            Skip to the content
          </a>
          <TallyProvider>
            <SiteBar />
            {children}
            <SiteFooter />
          </TallyProvider>
        </LookProvider>
      </body>
    </html>
  );
}
