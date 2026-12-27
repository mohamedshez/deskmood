import { CHANNEL } from '@deskmood/core';
import { ipcMain, type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { answer, type Calls, type Role } from './calls';
import { isOurs } from './security';

const MAX_DRAWING_BYTES = 256 * 1024 * 1024;

type Listeners = { drawn: (id: string, png: Uint8Array | null) => void; interfaceReady: () => void };

/** The only way in from the pages. Requests count only when they come from the top frame of a window we opened. */
export class Bridge {
  private readonly roles = new Map<number, Role>();
  private readonly loaded = new Set<Role>();

  readonly register = (window: BrowserWindow, role: Role): void => {
    const { id } = window.webContents;
    this.roles.set(id, role);
    window.on('closed', () => {
      this.roles.delete(id);
      this.loaded.delete(role);
    });
  };

  /** True once the page in that window has asked for the state, which it does when it is running. */
  isLoaded(role: Role): boolean {
    return this.loaded.has(role);
  }

  connect(calls: Calls, listeners: Listeners): void {
    ipcMain.handle(CHANNEL.call, (event, method: unknown, ...args: unknown[]) => {
      const role = this.roleOf(event);
      if (!role) throw new Error('This request did not come from the app.');
      if (method === 'getState') {
        this.loaded.add(role);
        if (role === 'control') listeners.interfaceReady();
      }
      return answer(calls, role, method, args);
    });
    ipcMain.on(CHANNEL.rendered, (event, id: unknown, png: unknown) => {
      if (this.roleOf(event) !== 'control' || typeof id !== 'string') return;
      const usable = png instanceof Uint8Array && png.byteLength <= MAX_DRAWING_BYTES;
      listeners.drawn(id, usable ? png : null);
    });
  }

  private roleOf({ sender, senderFrame }: IpcMainEvent | IpcMainInvokeEvent): Role | null {
    if (!senderFrame || senderFrame !== sender.mainFrame || !isOurs(senderFrame.url)) return null;
    return this.roles.get(sender.id) ?? null;
  }
}
