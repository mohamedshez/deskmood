'use client';

import { useAppState, useRun, useSave, useStore } from '../../lib/app';
import { Cards, Choice, ErrorText, LinkButton, PageTitle, Section, Switch } from '../controls';
import { Backup } from '../settings/backup';
import { Report } from '../settings/report';
import { Updates } from '../settings/updates';

const THEMES = [
  { value: 'system', label: 'Same as system' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export function SettingsPage() {
  return (
    <div className="page">
      <PageTitle>Settings</PageTitle>
      <Cards>
        <Theme />
        <Starting />
        <Backup />
        <Report />
        <Section title="Privacy" note="Nothing you make or do is sent anywhere." className="lg:col-span-2">
          <Privacy />
        </Section>
        <Updates />
        <About />
      </Cards>
    </div>
  );
}

function Theme() {
  const { settings } = useAppState();
  const { save, error } = useSave();
  return (
    <Section title="This window" className="self-stretch">
      <Choice legend="Theme" hideLegend value={settings.theme} options={THEMES} onChange={(theme) => void save({ theme })} />
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}

function Starting() {
  const { settings, capabilities, platform } = useAppState();
  const login = useSave();
  const tray = useSave();
  const start = capabilities.find((c) => c.id === 'launch-at-login');
  const place = platform === 'macos' ? 'menu bar' : platform === 'windows' ? 'notification area' : 'top bar';
  return (
    <Section title="Starting and closing" className="self-stretch">
      <Switch
        label="Start when I sign in"
        note={start && start.state !== 'ready' ? start.detail : undefined}
        checked={settings.launchAtLogin}
        disabled={start?.state === 'unavailable'}
        onChange={(launchAtLogin) => void login.save({ launchAtLogin })}
      />
      <ErrorText>{login.error}</ErrorText>
      <Switch
        label="Keep running when this window is closed"
        note={`Widgets, sounds and rules carry on. Open the window again from the ${place}.`}
        checked={settings.keepInTray}
        onChange={(keepInTray) => void tray.save({ keepInTray })}
      />
      <ErrorText>{tray.error}</ErrorText>
    </Section>
  );
}

const READS = [
  ['Looks', 'Your wallpaper and light or dark setting, once, so they can be put back', 'In the data folder'],
  ['Your own picture', 'The one file you choose', 'It stays where it is. Its location is in the data folder'],
  ['Monitor and widgets', 'Names and figures of the processor, graphics, memory, disks, network and battery', 'In memory for two minutes, then gone'],
  ['Rules', 'The time, battery, how long you have been away, and names of running programs', 'Your rules are in the data folder. The list of programs is not kept'],
  ['Note', 'What you type in it', 'In the data folder, and in backups you save'],
  ['Updates', 'The latest version number, from GitHub, only when you press the button', 'Not kept'],
];

function Privacy() {
  return (
    <table className="w-full text-left align-top">
      <thead className="text-small text-muted">
        <tr>
          <th scope="col" className="pr-4 pb-1.5 font-normal">
            Feature
          </th>
          <th scope="col" className="pr-4 pb-1.5 font-normal">
            What it reads
          </th>
          <th scope="col" className="pb-1.5 font-normal">
            Where it stays
          </th>
        </tr>
      </thead>
      <tbody>
        {READS.map(([feature, reads, stays]) => (
          <tr key={feature} className="border-t border-line align-top">
            <th scope="row" className="w-[24%] py-2 pr-4 font-semibold">
              {feature}
            </th>
            <td className="w-[40%] py-2 pr-4">{reads}</td>
            <td className="py-2">{stays}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function About() {
  const { api } = useStore();
  const { version, osName, dataFolder } = useAppState();
  const { run, error } = useRun();
  return (
    <Section title="About" className="self-stretch">
      <p>
        Version {version}, on {osName}
      </p>
      <p className="break-all text-muted">Data folder: {dataFolder}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <LinkButton onClick={() => void run(() => api.openDataFolder())}>Open data folder</LinkButton>
        <LinkButton onClick={() => void run(() => api.openLink('site'))}>Website</LinkButton>
        <LinkButton onClick={() => void run(() => api.openLink('repo'))}>Source code</LinkButton>
        <LinkButton onClick={() => void run(() => api.openLink('issues'))}>Report a problem</LinkButton>
      </div>
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}
