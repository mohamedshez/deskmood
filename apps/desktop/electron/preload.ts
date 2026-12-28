import type { AppState, DeskmoodApi, Snapshot } from '@deskmood/core';
import { contextBridge, ipcRenderer } from 'electron';
// Straight from its file: the package entry would add the whole validation library to every window.
import { CHANNEL } from '../../../packages/core/src/ipc';

const call = (method: keyof DeskmoodApi, ...args: unknown[]) => ipcRenderer.invoke(CHANNEL.call, method, ...args);

/** Listens on a channel and returns a function that stops. The event itself never reaches the page. */
function listen<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: unknown, value: T) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

/** Holds messages until the page starts listening, so nothing sent while it loads is lost. */
function held<T>(channel: string): (listener: (value: T) => void) => () => void {
  const listeners = new Set<(value: T) => void>();
  const waiting: T[] = [];
  listen<T>(channel, (value) => {
    if (listeners.size === 0) waiting.push(value);
    for (const listener of listeners) listener(value);
  });
  return (listener) => {
    listeners.add(listener);
    for (const value of waiting.splice(0)) listener(value);
    return () => listeners.delete(listener);
  };
}

const api: DeskmoodApi = {
  getState: () => call('getState'),
  updateSettings: (patch) => call('updateSettings', patch),
  applyLook: (lookId) => call('applyLook', lookId),
  choosePicture: () => call('choosePicture'),
  saveWallpaper: (id, preset) => call('saveWallpaper', id, preset),
  applyGalleryPhoto: (id) => call('applyGalleryPhoto', id),
  clearPicture: () => call('clearPicture'),
  dismissSettingsWarning: () => call('dismissSettingsWarning'),
  restoreOriginal: () => call('restoreOriginal'),
  setArranging: (on) => call('setArranging', on),
  resetWidgetPosition: (id) => call('resetWidgetPosition', id),
  startTimer: (minutes) => call('startTimer', minutes),
  stopTimer: () => call('stopTimer'),
  listApps: () => call('listApps'),
  saveBackup: () => call('saveBackup'),
  readBackup: () => call('readBackup'),
  restoreBackup: (token) => call('restoreBackup', token),
  getReport: () => call('getReport'),
  saveReport: () => call('saveReport'),
  checkForUpdate: () => call('checkForUpdate'),
  downloadUpdate: () => call('downloadUpdate'),
  openDataFolder: () => call('openDataFolder'),
  openLink: (target) => call('openLink', target),
  quit: () => call('quit'),
  onState: (listener) => {
    let heard = false;
    const stop = listen<AppState>(CHANNEL.state, (state) => {
      heard = true;
      listener(state);
    });
    void call('getState').then((state: AppState) => {
      if (!heard) listener(state);
    });
    return stop;
  },
  onSnapshot: (listener) => listen<Snapshot>(CHANNEL.snapshot, listener),
  onRenderRequest: held(CHANNEL.render),
  finishRender: (id, png) => ipcRenderer.send(CHANNEL.rendered, id, png),
  onSound: held(CHANNEL.sound),
};

contextBridge.exposeInMainWorld('deskmood', api);
