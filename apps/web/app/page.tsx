import type { Metadata } from 'next';
import { Hero } from '../components/hero';
import { NotYet } from '../components/not-yet';
import { Promises } from '../components/promises';
import { SystemTable } from '../components/system-table';
import { WallpaperMaker } from '../components/wallpaper-maker';
import { WholeDesktop } from '../components/whole-desktop';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function Home() {
  return (
    <main>
      <Hero />
      <WholeDesktop />
      <WallpaperMaker />
      <Promises />
      <SystemTable />
      <NotYet />
    </main>
  );
}
