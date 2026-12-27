import type { Metadata } from 'next';
import { BRAND } from '@deskmood/core';
import { PageTitle } from '../../components/page-title';
import { Topic } from '../../components/steps';

export const metadata: Metadata = {
  title: 'Privacy',
  description: `What ${BRAND.name} and this website know about you.`,
  alternates: { canonical: '/privacy/' },
};

export default function PrivacyPage() {
  return (
    <main>
      <PageTitle title="Privacy">
        We do not collect anything about you. This website adds up downloads and thumbs-up, and keeps only the totals.
      </PageTitle>
      <div className="wrap pb-(--section)">
        <Topic id="app" title="The app">
          <p>
            Your settings, looks, rules and notes are kept in one folder on your computer. They are never sent anywhere.
            There is no account, no analytics and no crash reporting.
          </p>
          <p>
            To show figures and follow your rules, the app reads things such as the names of your processor and graphics,
            how busy they are, whether you are on battery, how long the computer has been idle and which programs are
            running. It uses all of this on your computer, keeps no serial numbers and does not send any of it.
          </p>
          <p>
            A report you save for help contains no notes, no list of your programs and no folder names. It goes nowhere
            unless you send it to someone.
          </p>
        </Topic>
        <Topic id="online" title="When the app goes online">
          <p>
            Only when you press the button to check for an update, or to download one. It then asks GitHub for the newest
            release. GitHub sees your internet address, as it does when you open any page there. Nothing about your
            computer or your settings is added.
          </p>
        </Topic>
        <Topic id="site" title="This website">
          <p>
            No cookies, no visitor analytics and nothing loaded from other companies. The look you pick is forgotten when
            you close the page. A wallpaper you save is drawn in your browser and is not uploaded.
          </p>
          <p>
            We count two things: how often a Download button here is pressed, for each system, and how many thumbs-up we
            get. A press adds one to a total, and pressing the same download again before you reload the page adds
            nothing. We keep only the totals, without your internet address, a name, a time or anything else about you.
          </p>
          <p>
            If you give a thumbs-up, your browser keeps a note of it on your computer, so that it counts once. Clearing
            this website&rsquo;s data in your browser removes the note.
          </p>
          <p>
            The site and its totals are hosted by Vercel, and the installers by GitHub. Like any web host, each keeps
            ordinary logs of requests, which include internet addresses, under its own{' '}
            <a href="https://vercel.com/legal/privacy-policy" className="link">
              Vercel
            </a>{' '}
            or{' '}
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" className="link">
              GitHub
            </a>{' '}
            privacy policy.
          </p>
        </Topic>
        <Topic id="questions" title="Questions">
          <p>
            The code is public, so you can check all of this.{' '}
            <a href={BRAND.repoUrl} className="link font-semibold">
              Read the source
            </a>{' '}
            or{' '}
            <a href={`${BRAND.repoUrl}/issues`} className="link font-semibold">
              ask on GitHub
            </a>
            , where questions are public.
          </p>
        </Topic>
      </div>
    </main>
  );
}
