import type { Metadata } from 'next';
import { Hero } from '../components/hero';
import { Promises } from '../components/promises';
import { Studio } from '../components/studio/studio';
import { RunsOn } from '../components/system-table';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function Home() {
  return (
    <main>
      <Hero />
      <Studio />
      <Promises />
      <RunsOn />
    </main>
  );
}
