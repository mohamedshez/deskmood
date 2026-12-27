import type { Result } from '@deskmood/core';

export const done: Result = { ok: true, value: undefined };
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Turns a thrown error into a Result, so no method of the bridge ever rejects. */
export async function attempt<T>(work: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await work();
  } catch (error) {
    return fail(messageOf(error));
  }
}
