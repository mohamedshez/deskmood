import os from 'node:os';
import type { Platform } from '@deskmood/core';
import { linux } from './linux';
import { macos } from './macos';
import type { Run } from './run';
import type { DesktopSystem } from './types';
import { windows } from './windows';

export const platform: Platform = process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux';

export const desktopSystem = (run: Run): DesktopSystem =>
  platform === 'macos' ? macos(run, Number.parseInt(os.release(), 10)) : platform === 'windows' ? windows(run) : linux(run);
