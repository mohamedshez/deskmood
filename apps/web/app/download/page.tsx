import type { Metadata } from 'next';
import { BRAND, CHECKSUMS_FILE, DOWNLOADS, latestDownload, type DownloadId } from '@deskmood/core';
import { PageTitle } from '../../components/page-title';
import { Command, Steps, Topic } from '../../components/steps';

export const metadata: Metadata = {
  title: 'Download',
  description: `Download ${BRAND.name} for Mac, Windows or Ubuntu, with install steps for each.`,
  alternates: { canonical: '/download/' },
};

const INSTALLERS = Object.keys(DOWNLOADS) as DownloadId[];
const mac = DOWNLOADS['mac-arm64'];
const windows = DOWNLOADS['windows-x64'];
const ubuntu = DOWNLOADS['linux-x64'];

export default function DownloadPage() {
  return (
    <main>
      <PageTitle title="Download">
        Free for Mac, Windows and Ubuntu. No account, and nothing on your desktop changes until you ask.
      </PageTitle>

      <div className="gutter py-12 md:py-16">
        <ul aria-label="Installers">
          {INSTALLERS.map((id) => {
            const { file, label, needs } = DOWNLOADS[id];
            return (
              <li
                key={id}
                className="grid items-center gap-x-12 gap-y-3 border-b border-line py-5 first:pt-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_auto]"
              >
                <div>
                  <h2 className="text-[1.25rem] leading-tight font-bold tracking-normal [font-stretch:100%]">{label}</h2>
                  <p className="text-muted">{needs}</p>
                </div>
                <p className="min-w-0 break-words text-muted">{file}</p>
                <a
                  href={latestDownload(file)}
                  aria-label={`Download for ${label}`}
                  className="justify-self-start rounded-control bg-accent px-5 py-3 font-bold text-on-accent underline-offset-4 hover:underline"
                >
                  Download
                </a>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 max-w-[66ch] text-muted">
          Not sure which Mac you have? Open the Apple menu and choose About This Mac. A chip whose name starts with Apple
          is Apple silicon. There is no version for Macs with Intel yet.
        </p>
      </div>

      <div className="gutter">
        <Topic id="warning" title="Your system will warn you first">
          <p>
            Apple and Microsoft sell certificates that tell your system who made an app. {BRAND.name} does not have one
            yet, so macOS and Windows will say they cannot check it. That warning is about who made the app. It does not
            mean something was found in it.
          </p>
          <p>
            Go on only if you downloaded the file from this page. You can also{' '}
            <a href="#check" className="link font-semibold">
              check the file
            </a>{' '}
            first. You never need to turn off your system&apos;s protection, and you should not.
          </p>
        </Topic>

        <Topic id="mac" title="Install on a Mac">
          <Steps>
            <li>Open the file you downloaded and drag {BRAND.name} to Applications.</li>
            <li>
              Open {BRAND.name} from Applications. macOS says it was not opened, because Apple could not check it. Choose{' '}
              <strong>Done</strong>, not Move to Trash.
            </li>
            <li>
              Open <strong>System Settings</strong>, then <strong>Privacy &amp; Security</strong>, and scroll down to
              Security.
            </li>
            <li>
              Next to the line about {BRAND.name}, choose <strong>Open Anyway</strong>. It is there for about an hour
              after you tried to open the app.
            </li>
            <li>Confirm with your password. After this, {BRAND.name} opens like any other app.</li>
          </Steps>
          <p className="text-muted">
            The wording differs a little between versions of macOS. Apple describes the same steps in{' '}
            <a href="https://support.apple.com/en-us/102445" className="link">
              Safely open apps on your Mac
            </a>
            .
          </p>
        </Topic>

        <Topic id="windows" title="Install on Windows">
          <Steps>
            <li>Open the file you downloaded.</li>
            <li>
              If you see <strong>Windows protected your PC</strong>, choose <strong>More info</strong>. It names the file
              and says the publisher is unknown.
            </li>
            <li>
              Choose <strong>Run anyway</strong>, then follow the installer. It installs for your own account and does not
              need administrator rights.
            </li>
          </Steps>
          <p className="text-muted">
            If there is no Run anyway button, your organisation or Smart App Control does not allow unsigned apps. Please
            leave that protection on. {BRAND.name} cannot be installed on that computer for now.
          </p>
        </Topic>

        <Topic id="ubuntu" title="Install on Ubuntu">
          <p>Open a terminal in the folder with the file, usually Downloads, and run:</p>
          <Command>{`sudo apt install ./${ubuntu.file}`}</Command>
          <p>Then open {BRAND.name} from your apps. The part before the file name, ./, is needed.</p>
        </Topic>

        <Topic id="check" title="Check the file">
          <p>
            Every release comes with a list of SHA-256 values,{' '}
            <a href={latestDownload(CHECKSUMS_FILE)} className="link font-semibold">
              {CHECKSUMS_FILE}
            </a>
            . Work out the value of your own file in the folder you saved it to, and compare it with the line that has the
            same file name. If the two differ, delete the file and download it again.
          </p>
          <h3>On a Mac, in Terminal</h3>
          <Command>{`shasum -a 256 ${mac.file}`}</Command>
          <h3>On Windows, in PowerShell</h3>
          <Command>{`Get-FileHash ${windows.file}`}</Command>
          <p className="text-muted">Windows shows the value in capitals. Capitals and small letters mean the same here.</p>
          <h3>On Ubuntu, in a terminal</h3>
          <Command>{`sha256sum ${ubuntu.file}`}</Command>
        </Topic>

        <Topic id="remove" title="Remove it and get your desktop back">
          <p>
            Before you uninstall, open Looks in the app and choose <strong>Put my original desktop back</strong>. The app
            recorded your desktop before its first change. Then quit {BRAND.name} and remove it.
          </p>
          <ul className="flex flex-col gap-3">
            <li>
              <strong>Mac:</strong> move {BRAND.name} from Applications to the Trash.
            </li>
            <li>
              <strong>Windows:</strong> open Settings, then Apps, find {BRAND.name} and choose Uninstall.
            </li>
            <li>
              <strong>Ubuntu:</strong> run the command below.
            </li>
          </ul>
          <Command>{`sudo apt remove ${BRAND.slug}`}</Command>
          <p>
            Your settings stay in a folder of their own, in case you come back. To delete them too, open the data folder
            from the app before you uninstall, and delete it afterwards.
          </p>
          <p className="text-muted">
            Already uninstalled? Choose your wallpaper and light or dark mode again in your system settings.
          </p>
        </Topic>
      </div>
    </main>
  );
}
