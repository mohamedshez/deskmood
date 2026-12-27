'use client';

import { useEffect } from 'react';
import { BRAND, type DeskmoodApi } from '@deskmood/core';
import { AppProvider, useAppState } from '../lib/app';
import { accentStyle } from '../lib/accent';
import { renderPng } from '../lib/render';
import { playCue } from '../lib/voices';
import { useView, VIEW_TEXT, type View } from '../lib/views';
import { Home } from './pages/home';
import { Looks } from './pages/looks';
import { Monitor } from './pages/monitor';
import { Rules } from './pages/rules';
import { SettingsPage } from './pages/settings';
import { Sounds } from './pages/sounds';
import { Widgets } from './pages/widgets';
import { Sidebar } from './sidebar';
import { StatusLines } from './status-lines';
import { TopBar } from './top-bar';
import { UndoProvider } from './undo';
import { Welcome } from './welcome';

const PAGES: Record<View, () => React.ReactNode> = {
  home: Home,
  looks: Looks,
  widgets: Widgets,
  sounds: Sounds,
  monitor: Monitor,
  rules: Rules,
  settings: SettingsPage,
};

/** This window also draws wallpapers and plays sounds for the main process. */
function serveMainProcess(api: DeskmoodApi) {
  const stopRender = api.onRenderRequest((request) => {
    void renderPng(request).then((png) => api.finishRender(request.id, png));
  });
  const stopSound = api.onSound(({ cue, volume }) => {
    playCue(cue, volume).catch((cause: unknown) => console.error('The sound could not be played', cause));
  });
  return () => {
    stopRender();
    stopSound();
  };
}

export function ControlWindow() {
  return (
    <AppProvider onConnect={serveMainProcess}>
      <Frame />
    </AppProvider>
  );
}

function Frame() {
  const { settings, currentLook, platform } = useAppState();
  const view = useView();
  const Page = PAGES[view];

  useEffect(() => {
    if (settings.theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    document.title = `${VIEW_TEXT[view]} - ${BRAND.name}`;
  }, [view]);

  return (
    <div style={accentStyle(currentLook)} className="bg-paper">
      {settings.welcomed ? (
        <UndoProvider>
          <div className="min-h-dvh md:grid md:h-dvh md:grid-cols-[13.5rem_minmax(0,1fr)]">
            <Sidebar view={view} />
            <div className="flex min-w-0 flex-col md:min-h-0">
              <TopBar />
              <main key={view} className="flex min-w-0 flex-1 flex-col md:min-h-0 md:overflow-y-auto">
                <StatusLines />
                <Page />
              </main>
            </div>
          </div>
        </UndoProvider>
      ) : (
        <>
          {platform === 'macos' && <div className="drag fixed inset-x-0 top-0 z-10 h-10" />}
          <Welcome />
        </>
      )}
    </div>
  );
}
