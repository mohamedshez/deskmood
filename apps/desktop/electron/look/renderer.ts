import { randomUUID } from 'node:crypto';
import type { Look, RenderRequest } from '@deskmood/core';
import { pngSize } from './drawings';

export type Size = Pick<RenderRequest, 'width' | 'height' | 'tiles'>;

const READY_TIMEOUT_MS = 10_000;
const RENDER_TIMEOUT_MS = 20_000;

const within = <T>(work: Promise<T>, ms: number, message: string): Promise<T> => {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/** Asks the control window for drawings and matches each answer to its question. */
export class Renderer {
  private readonly waiting = new Map<string, (png: Uint8Array | null) => void>();
  private markReady: () => void = () => undefined;
  readonly ready = new Promise<void>((resolve) => {
    this.markReady = resolve;
  });

  constructor(private readonly send: (request: RenderRequest) => void) {}

  interfaceReady(): void {
    this.markReady();
  }

  async render(look: Look, size: Size): Promise<Uint8Array> {
    await within(this.ready, READY_TIMEOUT_MS, 'The control window did not start, so the wallpaper could not be drawn.');
    const id = randomUUID();
    const answer = new Promise<Uint8Array | null>((resolve) => this.waiting.set(id, resolve));
    this.send({ id, look, ...size });
    try {
      const png = await within(answer, RENDER_TIMEOUT_MS, 'Drawing the wallpaper took too long.');
      const actual = png && pngSize(png);
      if (!png || actual?.width !== size.width || actual.height !== size.height) throw new Error('The wallpaper could not be drawn.');
      return png;
    } finally {
      this.waiting.delete(id);
    }
  }

  /** Answers nobody is waiting for are ignored. */
  finish(id: string, png: Uint8Array | null): void {
    this.waiting.get(id)?.(png);
  }
}
