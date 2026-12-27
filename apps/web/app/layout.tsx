import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import { BRAND } from '@deskmood/core';
import { LookProvider } from '../components/look-provider';
import { SiteFooter } from '../components/site-footer';
import { DESCRIPTION } from '../lib/words';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });

const title = `${BRAND.name}: ${BRAND.tagline.replace(/\.$/, '').toLowerCase()}`;

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.site),
  title: { default: title, template: `%s | ${BRAND.name}` },
  description: DESCRIPTION,
  applicationName: BRAND.name,
  icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' }, apple: '/apple-icon.png' },
  openGraph: {
    type: 'website',
    siteName: BRAND.name,
    title,
    description: DESCRIPTION,
    url: '/',
    images: [{ url: '/share.png', width: 1200, height: 630, alt: `${BRAND.tagline} Large stripes on orange.` }],
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <LookProvider>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-10 focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
          >
            Skip to the content
          </a>
          {children}
          <SiteFooter />
        </LookProvider>
      </body>
    </html>
  );
}
