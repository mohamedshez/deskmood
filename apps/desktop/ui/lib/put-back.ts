import type { Result } from '@deskmood/core';

/** Puts a removed item back where it was, or at the end when the list is shorter now. */
export const putBack = <T>(list: readonly T[], item: T, index: number): T[] => list.toSpliced(index, 0, item);

/** The answer when there is nothing left to put back. */
export const done: Result = { ok: true, value: undefined };

export type UndoOffer = { text: string; undo: () => Promise<Result> };

/** A second deletion can arrive while the first undo is still applying the wallpaper. */
export const dismissUndo = (finished: UndoOffer) => (current: UndoOffer | null) =>
  current === finished ? null : current;
