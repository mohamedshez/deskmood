'use client';

import { WIDGET_IDS } from '@deskmood/core';
import { AppProvider, useAppState } from '../../lib/app';
import { WidgetFace } from './widget-face';

export function WidgetWindow() {
  return (
    <div data-widget>
      <AppProvider>
        <OneWidget />
      </AppProvider>
    </div>
  );
}

function OneWidget() {
  const { arranging, settings } = useAppState();
  const asked = new URLSearchParams(window.location.search).get('id');
  const id = WIDGET_IDS.find((w) => w === asked);
  if (!id) return null;

  return (
    <div className="relative w-fit">
      <WidgetFace id={id} live={!settings.widgets[id].clickThrough && !arranging} />
      {arranging && <div className="drag absolute inset-0 border-4 border-dashed border-[#16191B] outline-2 -outline-offset-2 outline-[#FBFBF9]" />}
    </div>
  );
}
