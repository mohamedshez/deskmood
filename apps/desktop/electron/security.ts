import path from 'node:path';
import { app, session, type Session, type WebContents, type WebPreferences } from 'electron';
import { APP_ORIGIN, SCHEME, serveExport } from './protocol';

/** Only for "npm run dev". A packaged app always uses the pages it was shipped with. */
function developmentOrigin(): string | null {
  const address = process.env['DESKMOOD_UI_URL'];
  if (app.isPackaged || !address) return null;
  const url = new URL(address);
  return url.protocol === 'http:' && url.hostname === 'localhost' ? url.origin : null;
}

export const uiOrigin = (): string => developmentOrigin() ?? APP_ORIGIN;

/** Chromium reports the origin of our own scheme as "null", so the parts are compared instead. */
export function isOurs(address: string): boolean {
  try {
    const { protocol, host } = new URL(address);
    return `${protocol}//${host}` === uiOrigin();
  } catch {
    return false;
  }
}

/** Prepares a browser session: serves the interface and refuses every permission a page could ask for. */
export function prepareSession(name: string | null): Session {
  const target = name ? session.fromPartition(name) : session.defaultSession;
  if (target.protocol.isProtocolHandled(SCHEME)) return target;
  target.protocol.handle(SCHEME, serveExport(path.join(app.getAppPath(), 'ui', 'out')));
  target.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  target.setPermissionCheckHandler(() => false);
  target.setDevicePermissionHandler(() => false);
  target.setDisplayMediaRequestHandler(null);
  target.on('will-download', (event) => event.preventDefault());
  return target;
}

export const safePreferences = (): WebPreferences => ({
  preload: path.join(__dirname, 'preload.cjs'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webviewTag: false,
  // The spelling dictionary would be downloaded, and this app only uses the network when asked.
  spellcheck: false,
  devTools: !app.isPackaged,
});

/** Our windows only ever show our own pages, and never open another. */
export function lockContents(contents: WebContents): void {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event) => {
    if (!isOurs(event.url)) event.preventDefault();
  });
  contents.on('will-redirect', (event) => {
    if (!isOurs(event.url)) event.preventDefault();
  });
  contents.on('will-attach-webview', (event) => event.preventDefault());
}
