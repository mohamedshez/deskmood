import { mkdirSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BRAND } from '@deskmood/core';
import { app, Menu, protocol } from 'electron';
import { Bridge } from './bridge';
import { Controller } from './controller';
import { HIDDEN } from './autostart';
import { LoginItem } from './login';
import { desktopSystem, platform } from './os';
import { osName } from './os/name';
import { createRun, DryRun } from './os/run';
import { messageOf } from './result';
import { SCHEME } from './protocol';
import { selfTest, selfTestFile, writeSelfTest } from './self-test';
import { AppTray } from './tray';
import { runOnX11 } from './x11';

// Before anything else, before opening files, accessing displays or taking the single-instance lock.
// Not in development, where the end-to-end tests are attached to this very process.
if (platform === 'linux' && app.isPackaged) {
  const code = runOnX11(process.argv);
  if (code !== null) app.exit(code);
}

const testFile = selfTestFile(process.argv);
const changesAllowed = process.env['DESKMOOD_ALLOW_DESKTOP_CHANGES'] === '1';
// A self-test changes nothing unless it was told it may.
const isDryRun = process.env['DESKMOOD_DRY_RUN'] === '1' || (testFile !== null && !changesAllowed);

const chosenFolder = process.env['DESKMOOD_DATA_DIR'];
if (chosenFolder) app.setPath('userData', path.resolve(chosenFolder));
else if (testFile) app.setPath('userData', mkdtempSync(path.join(os.tmpdir(), `${BRAND.slug}-self-test-`)));
const folder = app.getPath('userData');
mkdirSync(folder, { recursive: true });
// Keeps Chromium's own files out of the folder the user can open.
app.setPath('sessionData', path.join(folder, 'browser'));

// Sounds play without a click in the window first, because the window is often hidden.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (platform === 'windows') app.setAppUserModelId(BRAND.appId);
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function failSelfTest(file: string, detail: string): void {
  app.exit(writeSelfTest(file, app.getVersion(), [{ name: 'Start', ok: false, detail }]));
}

async function start(): Promise<void> {
  if (!app.isPackaged) app.dock?.setIcon(path.join(app.getAppPath(), 'build', 'icons', '512x512.png'));
  const dryRun = isDryRun ? new DryRun(path.join(folder, 'dry-run.log')) : null;
  const system = desktopSystem(createRun(dryRun));
  const login = new LoginItem(dryRun);
  const bridge = new Bridge();
  const limits = await system.limits();

  Menu.setApplicationMenu(
    platform === 'macos'
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'fileMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null,
  );

  // The tray needs the controller and the controller reports to the tray.
  let tray: AppTray | null = null;
  const controller = new Controller({
    folder,
    osName: osName(process.getSystemVersion()),
    system,
    limits,
    dryRun,
    login,
    register: bridge.register,
    stateChanged: (state) => tray?.update(state),
  });
  bridge.connect(controller.calls, {
    interfaceReady: () => controller.renderer.interfaceReady(),
    drawn: (id, png) => controller.renderer.finish(id, png),
  });

  tray = new AppTray({
    open: () => controller.control.show(),
    applyLook: (id) => void controller.calls.applyLook(id).then((result) => controller.reportDesktop(result)),
    setPaused: (on) => void controller.calls.updateSettings({ paused: on }),
    setArranging: (on) => void controller.calls.setArranging(on),
    quit: () => app.quit(),
  });

  app.on('second-instance', (_event, args) => {
    if (!args.includes(HIDDEN)) controller.control.show();
  });
  app.on('activate', () => controller.control.show());
  app.on('before-quit', () => controller.prepareToQuit());

  controller.start();
  if (testFile) {
    controller.control.window.showInactive();
    const checks = await selfTest({ controller, bridge, system, changesAllowed: changesAllowed && !dryRun });
    controller.prepareToQuit();
    app.exit(writeSelfTest(testFile, app.getVersion(), checks));
  } else if (login.openedAtLogin) controller.control.hide();
  else controller.control.show();
}

if (!app.requestSingleInstanceLock()) {
  if (testFile) failSelfTest(testFile, 'Another copy is already running with this data folder.');
  else app.quit();
} else {
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      if (testFile) return failSelfTest(testFile, messageOf(error));
      console.error(error);
      app.exit(1);
    });
}
