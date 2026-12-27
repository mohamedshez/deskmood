import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { BRAND } from '@deskmood/core';
import './globals.css';

const archivo = Archivo({ subsets: ['latin', 'latin-ext'], axes: ['wdth'], variable: '--font-archivo' });

export const metadata: Metadata = {
  title: BRAND.name,
  // An app window has no tab icon. Without this the page asks for one and logs a missing file.
  icons: { icon: 'data:,' },
};
export const viewport: Viewport = { colorScheme: 'light dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
